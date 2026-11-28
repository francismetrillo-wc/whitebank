import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  ApplicantView,
  ProductView,
} from '../src/applications/application.types';
import type { ProblemDetails } from '../src/common/problem-details';
import {
  bearer,
  signInEveryone,
  type StaffName,
  startApi,
  type TestApi,
} from './support/api';

/** Spec: openspec/specs/loan-applications/spec.md */
describe('Seeded product and applicants (HTTP, real PostgreSQL)', () => {
  let app: TestApi;
  let tokens: Record<StaffName, string>;

  beforeAll(async () => {
    app = await startApi();
    tokens = await signInEveryone(app);
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (path: string, as: StaffName) =>
    request(app.getHttpServer()).get(path).set(bearer(tokens[as]));

  const expectNotPermitted = (response: request.Response) => {
    expect(response.status).toBe(403);
    expect((response.body as ProblemDetails).type).toBe(
      '/problems/not-permitted',
    );
    expect(Array.isArray(response.body)).toBe(false);
  };

  describe('the Personal Loan product', () => {
    it('is the only product, with its limits in centavos and months', async () => {
      const response = await get('/api/products', 'paolo').expect(200);

      expect(response.body).toEqual<ProductView[]>([
        {
          code: 'PL',
          name: 'Personal Loan',
          minAmountCentavos: 2_000_000,
          maxAmountCentavos: 50_000_000,
          minTenorMonths: 6,
          maxTenorMonths: 36,
          autoApprovalLimitCentavos: 30_000_000,
          monthlyRateBpByGrade: { A: 120, B: 140, C: 160 },
        },
      ]);
    });

    it('cannot be read by loan operations', async () => {
      expectNotPermitted(await get('/api/products', 'marco'));
    });
  });

  describe('the applicants', () => {
    it('are the five seeded ones, in reference order', async () => {
      const response = await get('/api/applicants', 'paolo').expect(200);

      expect(
        (response.body as ApplicantView[]).map((applicant) => [
          applicant.reference,
          applicant.fullName,
        ]),
      ).toEqual([
        ['APL-0001', 'Maria Santos'],
        ['APL-0002', 'Joel Reyes'],
        ['APL-0003', 'Ramon Cruz'],
        ['APL-0004', 'Nico Villareal'],
        ['APL-0005', 'Rafael Gomez'],
      ]);
    });

    it('carry what is on file for each of them', async () => {
      const response = await get('/api/applicants', 'paolo').expect(200);
      const onFile = (response.body as ApplicantView[]).map(
        ({ id, reference, ...rest }) => {
          expect(id).toEqual(expect.any(String));
          expect(reference).toMatch(/^APL-\d{4}$/);
          return rest;
        },
      );

      expect(onFile).toEqual([
        {
          fullName: 'Maria Santos',
          dateOfBirth: '1995-03-14',
          employerName: 'Lumen Health Systems',
          employedSince: '2019-06-01',
          monthlyIncomeCentavos: 7_800_000,
          monthlyObligationsCentavos: 1_200_000,
        },
        {
          fullName: 'Joel Reyes',
          dateOfBirth: '1999-08-22',
          employerName: 'Brightline BPO Services',
          employedSince: '2023-09-01',
          monthlyIncomeCentavos: 5_600_000,
          monthlyObligationsCentavos: 600_000,
        },
        {
          fullName: 'Ramon Cruz',
          dateOfBirth: '1974-05-09',
          employerName: 'Undisclosed trading company',
          employedSince: '2021-02-01',
          monthlyIncomeCentavos: 6_000_000,
          monthlyObligationsCentavos: 0,
        },
        {
          fullName: 'Nico Villareal',
          dateOfBirth: '1991-01-30',
          employerName: 'Sierra Telecom',
          employedSince: '2018-04-01',
          monthlyIncomeCentavos: 7_000_000,
          monthlyObligationsCentavos: 3_010_000,
        },
        {
          fullName: 'Rafael Gomez',
          dateOfBirth: '1982-07-17',
          employerName: 'Gomez Hardware (owner)',
          employedSince: '2012-03-01',
          monthlyIncomeCentavos: 18_000_000,
          monthlyObligationsCentavos: 3_500_000,
        },
      ]);
    });

    it('cannot be listed by an approver', async () => {
      expectNotPermitted(await get('/api/applicants', 'rina'));
    });
  });

  it('puts the seeded values back when it starts again', async () => {
    const database = app.get(DataSource);
    const seeded = async () => ({
      maxAmount: (
        await database.query<{ value: string }[]>(
          `SELECT max_amount_centavos AS value FROM products WHERE code = 'PL'`,
        )
      )[0].value,
      mariaIncome: (
        await database.query<{ value: string }[]>(
          `SELECT monthly_income_centavos AS value FROM applicants WHERE reference = 'APL-0001'`,
        )
      )[0].value,
    });
    // Changed directly in the stored data: this release has no screen for it.
    await database.query(
      `UPDATE products SET max_amount_centavos = 40000000 WHERE code = 'PL'`,
    );
    await database.query(
      `UPDATE applicants SET monthly_income_centavos = 1 WHERE reference = 'APL-0001'`,
    );

    const second = await startApi();
    try {
      expect(await seeded()).toEqual({
        maxAmount: '50000000',
        mariaIncome: '7800000',
      });
    } finally {
      await second.close();
    }
  });

  it('still has one product and five applicants, with the same ids, after starting a second time', async () => {
    const database = app.get(DataSource);
    const ids = async () => ({
      products: await database.query<{ id: string; code: string }[]>(
        'SELECT id, code FROM products ORDER BY code',
      ),
      applicants: await database.query<{ id: string; reference: string }[]>(
        'SELECT id, reference FROM applicants ORDER BY reference',
      ),
    });
    const before = await ids();

    const second = await startApi();
    try {
      const after = await ids();
      expect(after.products).toHaveLength(1);
      expect(after.applicants).toHaveLength(5);
      // Applications point at these by id, so a restart must not issue new ones.
      expect(after).toEqual(before);
    } finally {
      await second.close();
    }
  });
});
