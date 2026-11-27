import { DataSource } from 'typeorm';
import {
  clearLendingData,
  createApplication,
  seededApplicants,
  signInEveryone,
  startApi,
  type TestApi,
} from './support/api';

/**
 * The service enforces the lending rules first. These constraints are the
 * backstop: what the database itself refuses, whatever code asks.
 *
 * Spec: openspec/changes/add-application-capture/specs/loan-applications/spec.md
 * ("Records carry the tenant identifier") and design.md.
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
       FROM unnest(ARRAY['products', 'applicants', 'applications', 'case_history']) AS name`,
    );

    expect(rows.map((row) => row.name)).toEqual([
      'products',
      'applicants',
      'applications',
      'case_history',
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
        { status: 'APPROVED' },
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
  });

  describe('products and applicants', () => {
    it('refuse a second product with the same code', async () => {
      await expect(
        database.query(
          `INSERT INTO products (code, name, min_amount_centavos, max_amount_centavos, min_tenor_months, max_tenor_months)
           VALUES ('PL', 'Another loan', 100, 200, 1, 2)`,
        ),
      ).rejects.toThrow(/unique constraint/);
    });

    it.each([
      [
        'a maximum amount below the minimum',
        `('XX', 'Broken', 200, 100, 1, 2)`,
        'products_amount_range_is_valid',
      ],
      [
        'a maximum tenor below the minimum',
        `('XX', 'Broken', 100, 200, 12, 6)`,
        'products_tenor_range_is_valid',
      ],
    ])('refuse a product with %s', async (_label, values, constraint) => {
      await expect(
        database.query(
          `INSERT INTO products (code, name, min_amount_centavos, max_amount_centavos, min_tenor_months, max_tenor_months)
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
    const application = await createApplication(app, paoloToken, {
      applicantId: applicants['Maria Santos'].id,
      productCode: 'PL',
    });

    const rows = await database.query<{ source: string; tenant_id: string }[]>(
      `SELECT 'application' AS source, a.tenant_id FROM applications a WHERE a.id = $1
       UNION ALL SELECT 'applicant', p.tenant_id FROM applicants p JOIN applications a ON a.applicant_id = p.id WHERE a.id = $1
       UNION ALL SELECT 'product', p.tenant_id FROM products p JOIN applications a ON a.product_id = p.id WHERE a.id = $1
       UNION ALL SELECT 'history', h.tenant_id FROM case_history h WHERE h.application_id = $1`,
      [application.id],
    );

    expect(rows).toEqual([
      { source: 'application', tenant_id: 'whitebank' },
      { source: 'applicant', tenant_id: 'whitebank' },
      { source: 'product', tenant_id: 'whitebank' },
      { source: 'history', tenant_id: 'whitebank' },
    ]);
  });
});
