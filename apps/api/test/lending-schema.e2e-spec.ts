import { DataSource } from 'typeorm';
import {
  clearLendingData,
  createApplication,
  seededApplicants,
  signInEveryone,
  startApi,
  submitApplication,
  type TestApi,
} from './support/api';

/**
 * The service enforces the lending rules first. These constraints are the
 * backstop: what the database itself refuses, whatever code asks.
 *
 * Specs: openspec/specs/loan-applications/spec.md ("Records carry the tenant
 * identifier"), and for the decision tables
 * openspec/specs/credit-decision/spec.md
 * ("A record cannot be changed, removed or emptied").
 */
describe('Lending tables (real PostgreSQL)', () => {
  let app: TestApi;
  let database: DataSource;
  let paoloToken: string;
  let ids: { applicant: string; product: string; user: string };

  beforeAll(async () => {
    app = await startApi();
    database = app.get(DataSource);
    paoloToken = (await signInEveryone(app)).paolo;

    const one = async (sql: string) =>
      (await database.query<{ id: string }[]>(sql))[0].id;
    ids = {
      applicant: await one(
        `SELECT id FROM applicants WHERE reference = 'APL-0001'`,
      ),
      product: await one(`SELECT id FROM products WHERE code = 'PL'`),
      user: await one(`SELECT id FROM users WHERE username = 'paolo.tan'`),
    };
  });

  beforeEach(async () => {
    await clearLendingData(app);
  });

  afterAll(async () => {
    await clearLendingData(app);
    await app.close();
  });

  it('exist once the API has started', async () => {
    const rows = await database.query<{ name: string | null }[]>(
      `SELECT to_regclass('public.' || name)::text AS name
       FROM unnest(ARRAY['products', 'applicants', 'applications', 'case_history', 'decision_records', 'simulator_settings', 'recommendations']) AS name`,
    );

    expect(rows.map((row) => row.name)).toEqual([
      'products',
      'applicants',
      'applications',
      'case_history',
      'decision_records',
      'simulator_settings',
      'recommendations',
    ]);
  });

  /** Inserts an application row directly, bypassing the API and its rules. */
  const insertApplication = (overrides: Record<string, unknown> = {}) => {
    const row: Record<string, unknown> = {
      reference: 'APP-900001',
      applicant_id: ids.applicant,
      product_id: ids.product,
      status: 'DRAFT',
      requested_amount_centavos: 15_000_000,
      requested_tenor_months: 24,
      declared_monthly_income_centavos: 7_800_000,
      monthly_obligations_centavos: 1_200_000,
      consent_credit_bureau: true,
      consent_data_processing: true,
      consent_terms: true,
      terms_version: null,
      created_by_user_id: ids.user,
      created_at: '2026-12-01T02:00:00Z',
      updated_at: '2026-12-01T02:00:00Z',
      submitted_by_user_id: null,
      submitted_at: null,
      ...overrides,
    };
    const columns = Object.keys(row);
    return database.query(
      `INSERT INTO applications (${columns.join(', ')})
       VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})`,
      Object.values(row),
    );
  };
  const submitted = {
    status: 'SUBMITTED',
    terms_version: '3.2',
    submitted_at: '2026-12-01T02:05:00Z',
  };

  describe('applications', () => {
    it('accept a well-formed draft and a well-formed submitted application', async () => {
      await insertApplication();
      await insertApplication({
        reference: 'APP-900002',
        ...submitted,
        submitted_by_user_id: ids.user,
      });

      const rows = await database.query<{ count: string }[]>(
        'SELECT count(*) AS count FROM applications',
      );
      expect(Number(rows[0].count)).toBe(2);
    });

    it.each<[string, Record<string, unknown>, string]>([
      [
        'a status that is not known',
        // With approved terms, so that the status is the only thing wrong:
        // a status the database does not know is not among those that
        // carry none.
        {
          status: 'MAYBE',
          approved_amount_centavos: 15_000_000,
          approved_tenor_months: 24,
          approved_monthly_rate_bp: 120,
          approved_grade: 'A',
        },
        'applications_status_is_known',
      ],
      [
        'an amount of zero',
        { requested_amount_centavos: 0 },
        'applications_amount_is_positive',
      ],
      [
        'a tenor of zero',
        { requested_tenor_months: 0 },
        'applications_tenor_is_positive',
      ],
      [
        'an income of zero',
        { declared_monthly_income_centavos: 0 },
        'applications_income_is_positive',
      ],
      [
        'negative obligations',
        { monthly_obligations_centavos: -1 },
        'applications_obligations_not_negative',
      ],
      [
        'a draft that claims a submission time',
        { submitted_at: '2026-12-01T02:05:00Z' },
        'applications_submission_is_recorded',
      ],
      [
        'a submitted application with no submitter',
        { ...submitted, submitted_by_user_id: null },
        'applications_submission_is_recorded',
      ],
      [
        'a submitted application with no terms version',
        {
          ...submitted,
          submitted_by_user_id: 'ids.user',
          terms_version: null,
        },
        'applications_submission_is_recorded',
      ],
      [
        'a submitted application with no amount',
        {
          ...submitted,
          submitted_by_user_id: 'ids.user',
          requested_amount_centavos: null,
        },
        'applications_complete_once_submitted',
      ],
      [
        'a submitted application with obligations never entered',
        {
          ...submitted,
          submitted_by_user_id: 'ids.user',
          monthly_obligations_centavos: null,
        },
        'applications_complete_once_submitted',
      ],
      [
        'a submitted application missing a consent',
        {
          ...submitted,
          submitted_by_user_id: 'ids.user',
          consent_data_processing: false,
        },
        'applications_complete_once_submitted',
      ],
    ])('refuse %s', async (_label, overrides, constraint) => {
      // The table is built before the ids are known, so a marker stands in.
      const resolved = Object.fromEntries(
        Object.entries(overrides).map(([column, value]) => [
          column,
          value === 'ids.user' ? ids.user : value,
        ]),
      );

      await expect(insertApplication(resolved)).rejects.toThrow(constraint);

      const rows = await database.query<{ count: string }[]>(
        'SELECT count(*) AS count FROM applications',
      );
      expect(Number(rows[0].count)).toBe(0);
    });

    it('refuse a second application with the same reference', async () => {
      await insertApplication();

      await expect(insertApplication()).rejects.toThrow(/unique constraint/);
    });

    /** What an approved application carries, by the policy or by a person. */
    const approvedTerms = {
      approved_amount_centavos: 15_000_000,
      approved_tenor_months: 24,
      approved_monthly_rate_bp: 120,
      approved_grade: 'A',
    };

    it.each(['REFERRED', 'DECLINED', 'RECOMMENDED', 'ESCALATED'])(
      'accept the status %s, with everything a submission records and no approved terms',
      async (status) => {
        await insertApplication({
          ...submitted,
          status,
          submitted_by_user_id: ids.user,
        });

        const rows = await database.query<{ status: string }[]>(
          'SELECT status FROM applications',
        );
        expect(rows).toEqual([{ status }]);
      },
    );

    it.each(['AUTO_APPROVED', 'APPROVED'])(
      'accept the status %s, with its approved terms',
      async (status) => {
        await insertApplication({
          ...submitted,
          ...approvedTerms,
          status,
          submitted_by_user_id: ids.user,
        });

        const rows = await database.query<{ status: string }[]>(
          'SELECT status FROM applications',
        );
        expect(rows).toEqual([{ status }]);
      },
    );

    it.each<[string, Record<string, unknown>, string]>([
      [
        'an approved application with no approved terms',
        { status: 'APPROVED' },
        'applications_approved_terms_follow_status',
      ],
      [
        'an automatically approved application with no approved terms',
        { status: 'AUTO_APPROVED' },
        'applications_approved_terms_follow_status',
      ],
      [
        'approved terms on an application that is only referred',
        { status: 'REFERRED', ...approvedTerms },
        'applications_approved_terms_follow_status',
      ],
      [
        'approved terms on a declined application',
        { status: 'DECLINED', ...approvedTerms },
        'applications_approved_terms_follow_status',
      ],
      [
        'approved terms with the rate missing',
        {
          status: 'APPROVED',
          ...approvedTerms,
          approved_monthly_rate_bp: null,
        },
        'applications_approved_terms_are_whole',
      ],
      [
        'approved terms with the grade missing',
        { status: 'APPROVED', ...approvedTerms, approved_grade: null },
        'applications_approved_terms_are_whole',
      ],
      [
        'an approved amount of zero',
        { status: 'APPROVED', ...approvedTerms, approved_amount_centavos: 0 },
        'applications_approved_terms_are_valid',
      ],
      [
        'an approved tenor of zero',
        { status: 'APPROVED', ...approvedTerms, approved_tenor_months: 0 },
        'applications_approved_terms_are_valid',
      ],
      [
        'a negative approved rate',
        { status: 'APPROVED', ...approvedTerms, approved_monthly_rate_bp: -1 },
        'applications_approved_terms_are_valid',
      ],
      [
        'an approved grade that has no rate',
        { status: 'APPROVED', ...approvedTerms, approved_grade: 'D' },
        'applications_approved_terms_are_valid',
      ],
    ])('refuse %s', async (_label, overrides, constraint) => {
      await expect(
        insertApplication({
          ...submitted,
          submitted_by_user_id: ids.user,
          ...overrides,
        }),
      ).rejects.toThrow(constraint);
    });

    it('refuse a decided application that was never submitted', async () => {
      await expect(insertApplication({ status: 'REFERRED' })).rejects.toThrow(
        'applications_submission_is_recorded',
      );
    });
  });

  describe('decision records', () => {
    /** A referred application to hang records on, inserted directly. */
    const referredApplication = async (): Promise<string> => {
      await insertApplication({
        ...submitted,
        status: 'REFERRED',
        submitted_by_user_id: ids.user,
      });
      const rows = await database.query<{ id: string }[]>(
        `SELECT id FROM applications WHERE reference = 'APP-900001'`,
      );
      return rows[0].id;
    };
    /** Inserts a decision record directly, bypassing the API and the policy. */
    const insertRecord = (
      applicationId: string,
      overrides: Record<string, unknown> = {},
    ) => {
      const row: Record<string, unknown> = {
        application_id: applicationId,
        sequence: 1,
        policy_version: 'v1',
        outcome: 'REFER',
        score: 612,
        grade: 'C',
        complete: true,
        simulated: true,
        inputs: '{}',
        result: '{}',
        decided_at: '2026-12-01T02:05:00Z',
        ...overrides,
      };
      const columns = Object.keys(row);
      return database.query(
        `INSERT INTO decision_records (${columns.join(', ')})
         VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})`,
        Object.values(row),
      );
    };
    const recordCount = async () =>
      Number(
        (
          await database.query<{ count: string }[]>(
            'SELECT count(*) AS count FROM decision_records',
          )
        )[0].count,
      );

    it('accept a scored record, and a record made without a score', async () => {
      const applicationId = await referredApplication();

      await insertRecord(applicationId);
      await insertRecord(applicationId, {
        sequence: 2,
        score: null,
        grade: null,
        complete: false,
      });

      expect(await recordCount()).toBe(2);
    });

    it.each<[string, Record<string, unknown>, string]>([
      [
        'a number of zero',
        { sequence: 0 },
        'decision_records_sequence_is_positive',
      ],
      [
        'an outcome that is not known',
        { outcome: 'MAYBE' },
        'decision_records_outcome_is_known',
      ],
      [
        'a grade that is not known',
        { grade: 'F' },
        'decision_records_grade_is_known',
      ],
      [
        'a score with no grade',
        { grade: null },
        'decision_records_score_has_grade',
      ],
      [
        'a grade with no score',
        { score: null },
        'decision_records_score_has_grade',
      ],
      [
        'an approval made without a service',
        { outcome: 'APPROVE', score: 742, grade: 'A', complete: false },
        'decision_records_approval_is_complete_and_scored',
      ],
      [
        'an approval with no score',
        { outcome: 'APPROVE', score: null, grade: null },
        'decision_records_approval_is_complete_and_scored',
      ],
    ])('refuse %s', async (_label, overrides, constraint) => {
      const applicationId = await referredApplication();

      await expect(insertRecord(applicationId, overrides)).rejects.toThrow(
        constraint,
      );

      expect(await recordCount()).toBe(0);
    });

    it('refuse a second record with the same number for one application', async () => {
      const applicationId = await referredApplication();
      await insertRecord(applicationId);

      await expect(insertRecord(applicationId)).rejects.toThrow(
        'decision_records_one_per_number',
      );
    });

    it('refuse a record for an application that does not exist', async () => {
      await expect(
        insertRecord('00000000-0000-4000-8000-000000000000'),
      ).rejects.toThrow(/foreign key constraint/);
    });

    it.each([
      ['a change', `UPDATE decision_records SET score = 800, grade = 'A'`],
      ['a removal', 'DELETE FROM decision_records'],
      ['being emptied', 'TRUNCATE decision_records CASCADE'],
      [
        'being emptied together with its application',
        'TRUNCATE decision_records, recommendations, case_history, applications',
      ],
    ])('refuse %s once written', async (_label, statement) => {
      const applicationId = await referredApplication();
      await insertRecord(applicationId);

      await expect(database.query(statement)).rejects.toThrow(
        /decision_records is append-only|case_history is append-only/,
      );

      expect(
        await database.query(
          'SELECT sequence, score, grade FROM decision_records',
        ),
      ).toEqual([{ sequence: 1, score: 612, grade: 'C' }]);
    });
  });

  describe('recommendations', () => {
    /** A recommended application with a decision, and a second user, inserted directly. */
    const recommendedApplication = async () => {
      await insertApplication({
        ...submitted,
        status: 'RECOMMENDED',
        submitted_by_user_id: ids.user,
      });
      const one = async (sql: string, parameters: unknown[] = []) =>
        (await database.query<{ id: string }[]>(sql, parameters))[0].id;
      const application = await one(
        `SELECT id FROM applications WHERE reference = 'APP-900001'`,
      );
      const decision = await one(
        `INSERT INTO decision_records (application_id, sequence, policy_version, outcome, score, grade, complete, simulated, inputs, result, decided_at)
         VALUES ($1, 1, 'v1', 'REFER', 612, 'C', true, true, '{}', '{}', '2026-12-01T02:05:00Z')
         RETURNING id`,
        [application],
      );
      const approver = await one(
        `SELECT id FROM users WHERE username = 'rina.aquino'`,
      );
      return { application, decision, approver };
    };
    type Setup = Awaited<ReturnType<typeof recommendedApplication>>;
    /** Inserts a recommendation directly, bypassing the API and its rules. */
    const insertRecommendation = (
      setup: Setup,
      overrides: Record<string, unknown> = {},
    ) => {
      const row: Record<string, unknown> = {
        application_id: setup.application,
        sequence: 1,
        decision_record_id: setup.decision,
        outcome: 'APPROVE',
        amount_centavos: 10_000_000,
        tenor_months: 36,
        counter_offer: true,
        is_override: false,
        reason_code: null,
        rationale: null,
        recommended_by_user_id: ids.user,
        recommended_at: '2026-12-01T02:10:00Z',
        ...overrides,
      };
      const columns = Object.keys(row);
      const places = columns.map((_, index) => '$' + String(index + 1));
      return database.query(
        'INSERT INTO recommendations (' +
          columns.join(', ') +
          ') VALUES (' +
          places.join(', ') +
          ')',
        Object.values(row),
      );
    };
    const decline = {
      outcome: 'DECLINE',
      amount_centavos: null,
      tenor_months: null,
      counter_offer: false,
      is_override: true,
      reason_code: 'RV-UNVERIFIED',
      rationale: 'The employer could not be reached.',
    };
    const decidedAt = '2026-12-01T03:00:00Z';
    const recommendationCount = async () =>
      Number(
        (
          await database.query<{ count: string }[]>(
            'SELECT count(*) AS count FROM recommendations',
          )
        )[0].count,
      );

    it('accept an approval, a decline, and how each ended', async () => {
      const setup = await recommendedApplication();

      await insertRecommendation(setup, {
        resolution: 'RETURNED',
        resolved_by_user_id: setup.approver,
        resolved_at: decidedAt,
        resolution_note: 'Please confirm the employment date.',
      });
      await insertRecommendation(setup, {
        sequence: 2,
        ...decline,
        escalated_by_user_id: setup.approver,
        escalated_at: decidedAt,
        resolution: 'DECLINED',
        resolved_by_user_id: setup.approver,
        resolved_at: decidedAt,
        resolution_reason_code: 'RV-AFFORDABILITY',
        resolution_note: 'Obligations were understated.',
      });
      await insertRecommendation(setup, {
        sequence: 3,
        resolution: 'APPROVED',
        resolved_by_user_id: setup.approver,
        resolved_at: decidedAt,
      });

      expect(await recommendationCount()).toBe(3);
    });

    it.each<[string, Record<string, unknown>, string]>([
      [
        'a number of zero',
        { sequence: 0 },
        'recommendations_sequence_is_positive',
      ],
      [
        'an outcome that is not known',
        { outcome: 'MAYBE' },
        'recommendations_outcome_is_known',
      ],
      [
        'an approval with no amount',
        { amount_centavos: null },
        'recommendations_terms_follow_outcome',
      ],
      [
        'an approval with no tenor',
        { tenor_months: null },
        'recommendations_terms_follow_outcome',
      ],
      [
        'a decline that carries terms',
        { ...decline, amount_centavos: 10_000_000, tenor_months: 36 },
        'recommendations_terms_follow_outcome',
      ],
      [
        'an amount of zero',
        { amount_centavos: 0 },
        'recommendations_terms_are_positive',
      ],
      [
        'an override with no reason code',
        { is_override: true, rationale: 'Payslips show a steady income.' },
        'recommendations_override_has_reason',
      ],
      [
        'an override with no rationale',
        { is_override: true, reason_code: 'RV-INCOME-VERIFIED' },
        'recommendations_override_has_reason',
      ],
      [
        'a decline that is not marked as an override',
        { ...decline, is_override: false },
        'recommendations_decline_is_override',
      ],
      [
        'an escalation with no time',
        { escalated_by_user_id: 'approver' },
        'recommendations_escalation_is_whole',
      ],
      [
        'an ending that is not known',
        {
          resolution: 'IGNORED',
          resolved_by_user_id: 'approver',
          resolved_at: decidedAt,
          // With a note, so that the unknown ending is the only thing wrong.
          resolution_note: 'Nobody looked at this.',
        },
        'recommendations_resolution_is_known',
      ],
      [
        'an ending with nobody who decided it',
        { resolution: 'APPROVED', resolved_at: decidedAt },
        'recommendations_resolution_is_whole',
      ],
      [
        'somebody who decided it, with no ending',
        { resolved_by_user_id: 'approver', resolved_at: decidedAt },
        'recommendations_resolution_is_whole',
      ],
      [
        'a return with no note',
        {
          resolution: 'RETURNED',
          resolved_by_user_id: 'approver',
          resolved_at: decidedAt,
        },
        'recommendations_decline_or_return_has_note',
      ],
      [
        'a decline by an approver with no reason code',
        {
          resolution: 'DECLINED',
          resolved_by_user_id: 'approver',
          resolved_at: decidedAt,
          resolution_note: 'Obligations were understated.',
        },
        'recommendations_decline_has_reason',
      ],
      [
        'its maker as the one who decided it',
        {
          resolution: 'APPROVED',
          resolved_by_user_id: 'maker',
          resolved_at: decidedAt,
        },
        'recommendations_maker_does_not_decide',
      ],
      [
        'its maker as the one who escalated it',
        { escalated_by_user_id: 'maker', escalated_at: decidedAt },
        'recommendations_maker_does_not_escalate',
      ],
    ])('refuse %s', async (_label, overrides, constraint) => {
      const setup = await recommendedApplication();
      // The table is built before the ids are known, so markers stand in.
      const people: Record<string, string> = {
        approver: setup.approver,
        maker: ids.user,
      };
      const resolved = Object.fromEntries(
        Object.entries(overrides).map(([column, value]) => [
          column,
          typeof value === 'string' && value in people ? people[value] : value,
        ]),
      );

      await expect(insertRecommendation(setup, resolved)).rejects.toThrow(
        constraint,
      );

      expect(await recommendationCount()).toBe(0);
    });

    it('refuse a second recommendation with the same number for one application', async () => {
      const setup = await recommendedApplication();
      await insertRecommendation(setup);

      await expect(insertRecommendation(setup)).rejects.toThrow(
        'recommendations_one_per_number',
      );
    });

    it('refuse a recommendation for an application or a decision that does not exist', async () => {
      const setup = await recommendedApplication();
      const nothing = '00000000-0000-4000-8000-000000000000';

      await expect(
        insertRecommendation({ ...setup, application: nothing }),
      ).rejects.toThrow(/foreign key constraint/);
      await expect(
        insertRecommendation({ ...setup, decision: nothing }),
      ).rejects.toThrow(/foreign key constraint/);
    });

    it('carry the tenant identifier', async () => {
      const setup = await recommendedApplication();
      await insertRecommendation(setup);

      expect(
        await database.query('SELECT tenant_id FROM recommendations'),
      ).toEqual([{ tenant_id: 'whitebank' }]);
    });
  });

  describe('simulator settings', () => {
    const settings = () =>
      database.query<{ service: string; next_call: string }[]>(
        'SELECT service, next_call FROM simulator_settings ORDER BY service',
      );

    it('hold one row for each simulated service, answering normally', async () => {
      expect(await settings()).toEqual([
        { service: 'CREDIT_BUREAU', next_call: 'OK' },
        { service: 'SCREENING', next_call: 'OK' },
      ]);
    });

    it.each([
      [
        'a service that is not one of the simulated ones',
        `INSERT INTO simulator_settings (service) VALUES ('CORE_BANKING')`,
        'simulator_settings_service_is_known',
      ],
      [
        'a behaviour that is not known',
        `UPDATE simulator_settings SET next_call = 'EXPLODE' WHERE service = 'SCREENING'`,
        'simulator_settings_next_call_is_known',
      ],
      [
        'a second row for one service',
        `INSERT INTO simulator_settings (service) VALUES ('SCREENING')`,
        'simulator_settings_pkey',
      ],
      [
        'a user who does not exist',
        `UPDATE simulator_settings SET updated_by_user_id = '00000000-0000-4000-8000-000000000000' WHERE service = 'SCREENING'`,
        'foreign key constraint',
      ],
    ])('refuse %s', async (_label, statement, constraint) => {
      await expect(database.query(statement)).rejects.toThrow(constraint);

      expect(await settings()).toEqual([
        { service: 'CREDIT_BUREAU', next_call: 'OK' },
        { service: 'SCREENING', next_call: 'OK' },
      ]);
    });
  });

  describe('products and applicants', () => {
    it('refuse a second product with the same code', async () => {
      await expect(
        database.query(
          `INSERT INTO products (code, name, min_amount_centavos, max_amount_centavos, min_tenor_months, max_tenor_months, auto_approval_limit_centavos, monthly_rate_bp_by_grade)
           VALUES ('PL', 'Another loan', 100, 200, 1, 2, 150, '{"A": 1, "B": 2, "C": 3}')`,
        ),
      ).rejects.toThrow(/unique constraint/);
    });

    it.each([
      [
        'a maximum amount below the minimum',
        `('XX', 'Broken', 200, 100, 1, 2, 150, '{"A": 1, "B": 2, "C": 3}')`,
        'products_amount_range_is_valid',
      ],
      [
        'a maximum tenor below the minimum',
        `('XX', 'Broken', 100, 200, 12, 6, 150, '{"A": 1, "B": 2, "C": 3}')`,
        'products_tenor_range_is_valid',
      ],
      [
        'an automatic approval limit of zero',
        `('XX', 'Broken', 100, 200, 1, 2, 0, '{"A": 1, "B": 2, "C": 3}')`,
        'products_auto_approval_limit_is_positive',
      ],
    ])('refuse a product with %s', async (_label, values, constraint) => {
      await expect(
        database.query(
          `INSERT INTO products (code, name, min_amount_centavos, max_amount_centavos, min_tenor_months, max_tenor_months, auto_approval_limit_centavos, monthly_rate_bp_by_grade)
           VALUES ${values}`,
        ),
      ).rejects.toThrow(constraint);
    });

    it('refuse a second applicant with the same reference', async () => {
      await expect(
        database.query(
          `INSERT INTO applicants (reference, full_name, date_of_birth, employer_name, employed_since, monthly_income_centavos, monthly_obligations_centavos)
           VALUES ('APL-0001', 'Someone Else', '1990-01-01', 'Nowhere', '2020-01-01', 100, 0)`,
        ),
      ).rejects.toThrow(/unique constraint/);
    });

    it.each([
      ['an income of zero', '0, 0', 'applicants_income_is_positive'],
      [
        'negative obligations',
        '100, -1',
        'applicants_obligations_not_negative',
      ],
    ])('refuse an applicant with %s', async (_label, money, constraint) => {
      await expect(
        database.query(
          `INSERT INTO applicants (reference, full_name, date_of_birth, employer_name, employed_since, monthly_income_centavos, monthly_obligations_centavos)
           VALUES ('APL-9999', 'Someone Else', '1990-01-01', 'Nowhere', '2020-01-01', ${money})`,
        ),
      ).rejects.toThrow(constraint);
    });
  });

  it('store every record with the tenant identifier', async () => {
    const applicants = await seededApplicants(app, paoloToken);
    const maria = applicants['Maria Santos'];
    const application = await createApplication(app, paoloToken, {
      applicantId: maria.id,
      productCode: 'PL',
      requestedAmountCentavos: 15_000_000,
      requestedTenorMonths: 24,
      declaredMonthlyIncomeCentavos: maria.monthlyIncomeCentavos,
      monthlyObligationsCentavos: maria.monthlyObligationsCentavos,
      consentCreditBureau: true,
      consentDataProcessing: true,
      consentTerms: true,
    });
    // Submitted, so that it has a decision record too.
    await submitApplication(app, paoloToken, application.id);

    const rows = await database.query<{ source: string; tenant_id: string }[]>(
      `SELECT 'application' AS source, a.tenant_id FROM applications a WHERE a.id = $1
       UNION ALL SELECT 'applicant', p.tenant_id FROM applicants p JOIN applications a ON a.applicant_id = p.id WHERE a.id = $1
       UNION ALL SELECT 'product', p.tenant_id FROM products p JOIN applications a ON a.product_id = p.id WHERE a.id = $1
       UNION ALL SELECT DISTINCT 'history', h.tenant_id FROM case_history h WHERE h.application_id = $1
       UNION ALL SELECT 'decision record', d.tenant_id FROM decision_records d WHERE d.application_id = $1
       UNION ALL SELECT DISTINCT 'simulator setting', s.tenant_id FROM simulator_settings s`,
      [application.id],
    );

    expect(rows).toEqual([
      { source: 'application', tenant_id: 'whitebank' },
      { source: 'applicant', tenant_id: 'whitebank' },
      { source: 'product', tenant_id: 'whitebank' },
      { source: 'history', tenant_id: 'whitebank' },
      { source: 'decision record', tenant_id: 'whitebank' },
      { source: 'simulator setting', tenant_id: 'whitebank' },
    ]);
  });
});
