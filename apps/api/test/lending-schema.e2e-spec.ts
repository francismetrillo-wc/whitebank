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
 * identifier"), for the decision tables
 * openspec/specs/credit-decision/spec.md
 * ("A record cannot be changed, removed or emptied"), and for the booking
 * tables openspec/specs/booking/spec.md ("A loan is
 * never booked twice", "Booking records carry the tenant identifier").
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
       FROM unnest(ARRAY['products', 'applicants', 'applications', 'case_history', 'decision_records', 'simulator_settings', 'recommendations',
         'bookings', 'loan_accounts', 'repayment_instalments', 'disbursements', 'simulated_core_accounts', 'simulated_disbursements']) AS name`,
    );

    expect(rows.map((row) => row.name)).toEqual([
      'products',
      'applicants',
      'applications',
      'case_history',
      'decision_records',
      'simulator_settings',
      'recommendations',
      'bookings',
      'loan_accounts',
      'repayment_instalments',
      'disbursements',
      'simulated_core_accounts',
      'simulated_disbursements',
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
        // Every table that refers to an application is named; the table
        // under test comes first, so its own guard is the one that answers.
        'TRUNCATE decision_records, recommendations, case_history, disbursements, repayment_instalments, loan_accounts, bookings, offers, applications, statement_requests',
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

  describe('bookings, loan accounts, instalments and disbursements', () => {
    /** An application awaiting its booking check, with a second user, inserted directly. */
    const pendingApplication = async () => {
      await insertApplication({
        ...submitted,
        status: 'BOOKING_PENDING_CHECK',
        submitted_by_user_id: ids.user,
        approved_amount_centavos: 15_000_000,
        approved_tenor_months: 24,
        approved_monthly_rate_bp: 120,
        approved_grade: 'A',
      });
      const one = async (sql: string) =>
        (await database.query<{ id: string }[]>(sql))[0].id;
      return {
        application: await one(
          `SELECT id FROM applications WHERE reference = 'APP-900001'`,
        ),
        maker: await one(
          `SELECT id FROM users WHERE username = 'marco.bautista'`,
        ),
        checker: await one(
          `SELECT id FROM users WHERE username = 'ella.reyes'`,
        ),
      };
    };
    type Setup = Awaited<ReturnType<typeof pendingApplication>>;

    const insert = async (
      table: string,
      row: Record<string, unknown>,
    ): Promise<string> => {
      const columns = Object.keys(row);
      const rows = await database.query<{ id: string }[]>(
        `INSERT INTO ${table} (${columns.join(', ')})
         VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})
         RETURNING id`,
        Object.values(row),
      );
      return rows[0].id;
    };
    const KEY = '55555555-5555-4555-8555-555555555555';
    const at = '2026-12-01T03:00:00Z';

    const booking = (setup: Setup, overrides: Record<string, unknown> = {}) =>
      insert('bookings', {
        application_id: setup.application,
        idempotency_key: KEY,
        amount_centavos: 15_000_000,
        tenor_months: 24,
        monthly_rate_bp: 120,
        made_by_user_id: setup.maker,
        made_at: at,
        ...overrides,
      });
    /** What a check that failed leaves on a booking. */
    const checkedAndFailed = (setup: Setup) => ({
      checked_by_user_id: setup.checker,
      checked_at: at,
      attempts: 1,
      last_failure_service: 'CORE_BANKING',
      last_failure_kind: 'NO_ANSWER',
      last_failure_mode: 'simulated',
      last_failed_at: at,
    });
    const account = (
      setup: Setup,
      bookingId: string,
      overrides: Record<string, unknown> = {},
    ) =>
      insert('loan_accounts', {
        application_id: setup.application,
        booking_id: bookingId,
        account_reference: 'LN-900001',
        provider: 'simulated-core-banking',
        mode: 'simulated',
        principal_centavos: 15_000_000,
        tenor_months: 24,
        monthly_rate_bp: 120,
        interest_centavos: 4_320_000,
        total_repayable_centavos: 19_320_000,
        opened_on: '2026-12-01',
        booked_at: at,
        ...overrides,
      });
    const instalment = (
      accountId: string,
      overrides: Record<string, unknown> = {},
    ) =>
      insert('repayment_instalments', {
        loan_account_id: accountId,
        number: 1,
        due_date: '2027-01-01',
        principal_centavos: 625_000,
        interest_centavos: 180_000,
        amount_centavos: 805_000,
        ...overrides,
      });
    const disbursement = (
      setup: Setup,
      accountId: string,
      overrides: Record<string, unknown> = {},
    ) =>
      insert('disbursements', {
        application_id: setup.application,
        loan_account_id: accountId,
        idempotency_key: KEY,
        disbursement_reference: 'DSB-900001',
        provider: 'simulated-disbursement',
        mode: 'simulated',
        amount_centavos: 15_000_000,
        released_at: at,
        ...overrides,
      });
    const rows = async (table: string): Promise<number> =>
      (
        await database.query<{ count: number }[]>(
          `SELECT count(*)::int AS count FROM ${table}`,
        )
      )[0].count;

    it('accept a booking, a checked booking that failed, and a whole booked loan', async () => {
      const setup = await pendingApplication();

      const bookingId = await booking(setup, checkedAndFailed(setup));
      const accountId = await account(setup, bookingId);
      await instalment(accountId);
      await instalment(accountId, { number: 2, due_date: '2027-02-01' });
      await disbursement(setup, accountId);

      expect([
        await rows('bookings'),
        await rows('loan_accounts'),
        await rows('repayment_instalments'),
        await rows('disbursements'),
      ]).toEqual([1, 1, 2, 1]);
    });

    it.each<[string, (setup: Setup) => Record<string, unknown>, string]>([
      [
        'an amount of zero',
        () => ({ amount_centavos: 0 }),
        'bookings_terms_are_valid',
      ],
      [
        'a tenor of zero',
        () => ({ tenor_months: 0 }),
        'bookings_terms_are_valid',
      ],
      [
        'a rate below zero',
        () => ({ monthly_rate_bp: -1 }),
        'bookings_terms_are_valid',
      ],
      [
        'a checker with no time',
        // With the attempt the check made, so that only this rule is broken.
        (setup) => ({ checked_by_user_id: setup.checker, attempts: 1 }),
        'bookings_check_is_whole',
      ],
      [
        'an attempt with no check',
        () => ({ attempts: 1 }),
        'bookings_attempts_follow_the_check',
      ],
      [
        'a check with no attempt',
        (setup) => ({ checked_by_user_id: setup.checker, checked_at: at }),
        'bookings_attempts_follow_the_check',
      ],
      [
        'a count of attempts below zero',
        () => ({ attempts: -1 }),
        'bookings_attempts_follow_the_check',
      ],
      [
        'its maker as its checker',
        (setup) => ({
          checked_by_user_id: setup.maker,
          checked_at: at,
          attempts: 1,
        }),
        'bookings_maker_does_not_check',
      ],
      [
        'a failure with no time',
        (setup) => ({ ...checkedAndFailed(setup), last_failed_at: null }),
        'bookings_failure_is_whole',
      ],
      [
        'a failure at a service it does not ask',
        (setup) => ({
          ...checkedAndFailed(setup),
          last_failure_service: 'CREDIT_BUREAU',
        }),
        'bookings_failure_is_known',
      ],
      [
        'a failure of a kind that is not known',
        (setup) => ({
          ...checkedAndFailed(setup),
          last_failure_kind: 'EXPLODED',
        }),
        'bookings_failure_is_known',
      ],
      [
        'a failure in a mode that is not one',
        (setup) => ({
          ...checkedAndFailed(setup),
          last_failure_mode: 'pretend',
        }),
        'bookings_failure_is_known',
      ],
      [
        'a failure with no attempt',
        () => ({
          last_failure_service: 'CORE_BANKING',
          last_failure_kind: 'NO_ANSWER',
          last_failure_mode: 'simulated',
          last_failed_at: at,
        }),
        'bookings_failure_follows_an_attempt',
      ],
    ])('refuse a booking with %s', async (_label, overrides, constraint) => {
      const setup = await pendingApplication();

      await expect(booking(setup, overrides(setup))).rejects.toThrow(
        constraint,
      );

      expect(await rows('bookings')).toBe(0);
    });

    it('refuse a booking for an application or by a user that does not exist', async () => {
      const setup = await pendingApplication();
      const nothing = '00000000-0000-4000-8000-000000000000';

      await expect(booking({ ...setup, application: nothing })).rejects.toThrow(
        /foreign key constraint/,
      );
      await expect(booking({ ...setup, maker: nothing })).rejects.toThrow(
        /foreign key constraint/,
      );
    });

    it.each<[string, Record<string, unknown>, string]>([
      [
        'a total that is not the principal plus the interest',
        { total_repayable_centavos: 19_320_001 },
        'loan_accounts_total_adds_up',
      ],
      [
        'a principal of zero',
        { principal_centavos: 0, total_repayable_centavos: 4_320_000 },
        'loan_accounts_terms_are_valid',
      ],
      [
        'interest below zero',
        { interest_centavos: -1, total_repayable_centavos: 14_999_999 },
        'loan_accounts_terms_are_valid',
      ],
      [
        'a mode that is not one',
        { mode: 'pretend' },
        'loan_accounts_mode_is_known',
      ],
    ])(
      'refuse a loan account with %s',
      async (_label, overrides, constraint) => {
        const setup = await pendingApplication();
        const bookingId = await booking(setup);

        await expect(account(setup, bookingId, overrides)).rejects.toThrow(
          constraint,
        );

        expect(await rows('loan_accounts')).toBe(0);
      },
    );

    it.each<[string, Record<string, unknown>, string]>([
      [
        'an amount that is not the sum of its parts',
        { amount_centavos: 805_001 },
        'repayment_instalments_amount_adds_up',
      ],
      [
        'a principal part below zero',
        { principal_centavos: -1, amount_centavos: 179_999 },
        'repayment_instalments_parts_are_not_negative',
      ],
      [
        'an interest part below zero',
        { interest_centavos: -1, amount_centavos: 624_999 },
        'repayment_instalments_parts_are_not_negative',
      ],
      [
        'a number of zero',
        { number: 0 },
        'repayment_instalments_number_is_positive',
      ],
    ])(
      'refuse an instalment with %s',
      async (_label, overrides, constraint) => {
        const setup = await pendingApplication();
        const accountId = await account(setup, await booking(setup));

        await expect(instalment(accountId, overrides)).rejects.toThrow(
          constraint,
        );

        expect(await rows('repayment_instalments')).toBe(0);
      },
    );

    it('refuse a second instalment with the same number for one account', async () => {
      const setup = await pendingApplication();
      const accountId = await account(setup, await booking(setup));
      await instalment(accountId);

      await expect(instalment(accountId)).rejects.toThrow(
        'repayment_instalments_one_per_number',
      );
    });

    it.each<[string, Record<string, unknown>, string]>([
      [
        'an amount of zero',
        { amount_centavos: 0 },
        'disbursements_amount_is_positive',
      ],
      [
        'a mode that is not one',
        { mode: 'pretend' },
        'disbursements_mode_is_known',
      ],
    ])(
      'refuse a disbursement with %s',
      async (_label, overrides, constraint) => {
        const setup = await pendingApplication();
        const accountId = await account(setup, await booking(setup));

        await expect(disbursement(setup, accountId, overrides)).rejects.toThrow(
          constraint,
        );

        expect(await rows('disbursements')).toBe(0);
      },
    );

    it('carry the tenant identifier, on every one of the four tables and on the simulators’ two', async () => {
      const setup = await pendingApplication();
      const accountId = await account(setup, await booking(setup));
      await instalment(accountId);
      await disbursement(setup, accountId);
      await database.query(
        `INSERT INTO simulated_core_accounts (idempotency_key, application_reference, borrower_reference,
           principal_centavos, tenor_months, monthly_rate_bp, interest_centavos, total_repayable_centavos, opened_on, schedule)
         VALUES ('a-key', 'APP-900001', 'APL-0001', 100, 1, 0, 0, 100, '2026-12-01', '[]')`,
      );
      await database.query(
        `INSERT INTO simulated_disbursements (idempotency_key, account_reference, amount_centavos, released_at)
         VALUES ('a-key', 'LN-000001', 100, now())`,
      );

      expect(
        await database.query(
          `SELECT 'bookings' AS source, tenant_id FROM bookings
           UNION ALL SELECT 'loan_accounts', tenant_id FROM loan_accounts
           UNION ALL SELECT 'repayment_instalments', tenant_id FROM repayment_instalments
           UNION ALL SELECT 'disbursements', tenant_id FROM disbursements
           UNION ALL SELECT 'simulated_core_accounts', tenant_id FROM simulated_core_accounts
           UNION ALL SELECT 'simulated_disbursements', tenant_id FROM simulated_disbursements`,
        ),
      ).toEqual(
        [
          'bookings',
          'loan_accounts',
          'repayment_instalments',
          'disbursements',
          'simulated_core_accounts',
          'simulated_disbursements',
        ].map((source) => ({ source, tenant_id: 'whitebank' })),
      );
    });

    it.each<[string, string]>([
      ['BOOKING_PENDING_CHECK', 'awaiting its booking check'],
      ['BOOKING_FAILED', 'with a failed booking'],
      ['BOOKED', 'booked'],
    ])(
      'refuse an application that is %s (%s) without approved terms',
      async (status) => {
        await expect(
          insertApplication({
            ...submitted,
            status,
            submitted_by_user_id: ids.user,
          }),
        ).rejects.toThrow('applications_approved_terms_follow_status');
      },
    );
  });

  describe('simulator settings', () => {
    const settings = () =>
      database.query<{ service: string; next_call: string }[]>(
        'SELECT service, next_call FROM simulator_settings ORDER BY service',
      );

    it('hold one row for each simulated service, answering normally', async () => {
      expect(await settings()).toEqual([
        { service: 'CORE_BANKING', next_call: 'OK' },
        { service: 'CREDIT_BUREAU', next_call: 'OK' },
        { service: 'DISBURSEMENT', next_call: 'OK' },
        { service: 'SCREENING', next_call: 'OK' },
      ]);
    });

    it.each([
      [
        'a service that is not one of the simulated ones',
        `INSERT INTO simulator_settings (service) VALUES ('E_SIGNATURE')`,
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
        { service: 'CORE_BANKING', next_call: 'OK' },
        { service: 'CREDIT_BUREAU', next_call: 'OK' },
        { service: 'DISBURSEMENT', next_call: 'OK' },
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
