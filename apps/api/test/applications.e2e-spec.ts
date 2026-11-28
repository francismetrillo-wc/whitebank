import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  ApplicantView,
  ApplicationSummaryView,
  ApplicationView,
} from '../src/applications/application.types';
import type { ProblemDetails } from '../src/common/problem-details';
import {
  bearer,
  clearLendingData,
  createApplication,
  readApplication,
  seededApplicants,
  signIn,
  signInEveryone,
  type StaffName,
  startApi,
  type TestApi,
  TestClock,
} from './support/api';

/** Spec: openspec/specs/loan-applications/spec.md */
describe('Loan applications (HTTP, real PostgreSQL)', () => {
  const now = new Date('2026-12-01T02:00:00.000Z');
  const clock = new TestClock(now);
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  let applicants: Record<string, ApplicantView>;

  beforeAll(async () => {
    app = await startApi({ clock });
    database = app.get(DataSource);
    tokens = await signInEveryone(app);
    applicants = await seededApplicants(app, tokens.paolo);
  });

  beforeEach(async () => {
    clock.set(now);
    await clearLendingData(app);
  });

  afterAll(async () => {
    await clearLendingData(app);
    await app.close();
  });

  // ---------------------------------------------------------------- helpers

  const http = () => request(app.getHttpServer());
  const post = (body: object, as: StaffName = 'paolo') =>
    http().post('/api/applications').set(bearer(tokens[as])).send(body);
  const patch = (id: string, body: object, as: StaffName = 'paolo') =>
    http().patch(`/api/applications/${id}`).set(bearer(tokens[as])).send(body);
  const submit = (id: string, as: StaffName = 'paolo') =>
    http().post(`/api/applications/${id}/submit`).set(bearer(tokens[as]));
  const open = (id: string, as: StaffName = 'paolo') =>
    http().get(`/api/applications/${id}`).set(bearer(tokens[as]));
  const list = (as: StaffName = 'paolo') =>
    http().get('/api/applications').set(bearer(tokens[as]));

  const countApplications = async (): Promise<number> => {
    const rows = await database.query<{ count: string }[]>(
      'SELECT count(*) AS count FROM applications',
    );
    return Number(rows[0].count);
  };

  /** A request body for the named applicant on the Personal Loan. */
  const forApplicant = (
    name: string,
    values: Record<string, unknown> = {},
  ) => ({
    applicantId: applicants[name].id,
    productCode: 'PL',
    ...values,
  });
  const allConsents = {
    consentCreditBureau: true,
    consentDataProcessing: true,
    consentTerms: true,
  };
  /** Maria Santos, ₱150,000.00 over 24 months: the complete application of the F1 flow. */
  const mariaComplete = () =>
    forApplicant('Maria Santos', {
      requestedAmountCentavos: 15_000_000,
      requestedTenorMonths: 24,
      declaredMonthlyIncomeCentavos: 7_800_000,
      monthlyObligationsCentavos: 1_200_000,
      ...allConsents,
    });
  const draft = (body: Record<string, unknown>) =>
    createApplication(app, tokens.paolo, body);

  const expectProblem = (
    response: request.Response,
    status: number,
    type: string,
  ): ProblemDetails => {
    expect(response.status).toBe(status);
    expect(response.headers['content-type']).toMatch(
      /application\/problem\+json/,
    );
    const problem = response.body as ProblemDetails;
    expect(problem.type).toBe(type);
    return problem;
  };
  const fieldsOf = (problem: ProblemDetails): string[] =>
    (problem.errors ?? []).map((error) => error.field);

  // -------------------------------------------------- creating a draft

  describe('creating a draft', () => {
    it('creates a draft holding exactly what the loan officer entered', async () => {
      const response = await post(mariaComplete()).expect(201);
      const application = response.body as ApplicationView;

      expect(application).toMatchObject({
        status: 'DRAFT',
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
        declaredMonthlyIncomeCentavos: 7_800_000,
        monthlyObligationsCentavos: 1_200_000,
        consentCreditBureau: true,
        consentDataProcessing: true,
        consentTerms: true,
        applicant: { fullName: 'Maria Santos', reference: 'APL-0001' },
        product: { code: 'PL', name: 'Personal Loan' },
        createdBy: { fullName: 'Paolo Tan' },
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      });
      expect(application.reference).toMatch(/^APP-\d{6}$/);
      expect(await countApplications()).toBe(1);
    });

    it('accepts a partial draft: an applicant and a product, nothing else', async () => {
      const application = await draft(forApplicant('Joel Reyes'));

      expect(application).toMatchObject({
        status: 'DRAFT',
        applicant: { fullName: 'Joel Reyes' },
        requestedAmountCentavos: null,
        requestedTenorMonths: null,
        declaredMonthlyIncomeCentavos: null,
        monthlyObligationsCentavos: null,
        consentCreditBureau: false,
        consentDataProcessing: false,
        consentTerms: false,
      });
    });

    it('gives a second application for the same applicant a different, later reference', async () => {
      const first = await draft(forApplicant('Maria Santos'));
      const second = await draft(forApplicant('Maria Santos'));

      expect(await countApplications()).toBe(2);
      expect(second.reference).not.toBe(first.reference);
      expect(second.reference > first.reference).toBe(true);
    });

    it('refuses an applicant that does not exist', async () => {
      const problem = expectProblem(
        await post({
          applicantId: '00000000-0000-4000-8000-000000000000',
          productCode: 'PL',
        }),
        422,
        '/problems/unknown-applicant',
      );

      expect(fieldsOf(problem)).toEqual(['applicantId']);
      expect(await countApplications()).toBe(0);
    });

    it('refuses a product that does not exist', async () => {
      const problem = expectProblem(
        await post({ ...forApplicant('Maria Santos'), productCode: 'HL' }),
        422,
        '/problems/unknown-product',
      );

      expect(fieldsOf(problem)).toEqual(['productCode']);
      expect(await countApplications()).toBe(0);
    });
  });

  // ------------------------------------------ values must be well formed

  describe('values must be well formed (400)', () => {
    const expectMalformed = async (
      values: Record<string, unknown>,
      field: string,
    ) => {
      const problem = expectProblem(
        await post(forApplicant('Maria Santos', values)),
        400,
        '/problems/validation-failed',
      );
      expect(fieldsOf(problem)).toEqual([field]);
      expect(await countApplications()).toBe(0);
    };

    it.each([
      ['a fraction of a centavo', 1_500_000.5],
      ['text', '150000'],
      ['a negative number', -1],
    ])('refuses an amount that is %s', async (_label, amount) => {
      await expectMalformed(
        { requestedAmountCentavos: amount },
        'requestedAmountCentavos',
      );
    });

    it.each([
      [
        'a tenor of 24.5',
        { requestedTenorMonths: 24.5 },
        'requestedTenorMonths',
      ],
      ['a tenor of -1', { requestedTenorMonths: -1 }, 'requestedTenorMonths'],
      [
        'a declared income of -1',
        { declaredMonthlyIncomeCentavos: -1 },
        'declaredMonthlyIncomeCentavos',
      ],
      [
        'obligations of -1',
        { monthlyObligationsCentavos: -1 },
        'monthlyObligationsCentavos',
      ],
    ])('refuses %s', async (_label, values, field) => {
      await expectMalformed(values, field);
    });

    it('refuses a declared income of zero as soon as it is entered', async () => {
      await expectMalformed(
        { declaredMonthlyIncomeCentavos: 0 },
        'declaredMonthlyIncomeCentavos',
      );
    });

    it('refuses to change a draft’s income to zero, and keeps the income it had', async () => {
      const application = await draft(mariaComplete());

      const problem = expectProblem(
        await patch(application.id, { declaredMonthlyIncomeCentavos: 0 }),
        400,
        '/problems/validation-failed',
      );

      expect(fieldsOf(problem)).toEqual(['declaredMonthlyIncomeCentavos']);
      const stored = await readApplication(app, tokens.paolo, application.id);
      expect(stored.declaredMonthlyIncomeCentavos).toBe(7_800_000);
    });

    it.each([
      [
        'a declared income of 100000000001 centavos',
        { declaredMonthlyIncomeCentavos: 100_000_000_001 },
        'declaredMonthlyIncomeCentavos',
      ],
      [
        'an amount of 100000000001 centavos',
        { requestedAmountCentavos: 100_000_000_001 },
        'requestedAmountCentavos',
      ],
      [
        'obligations of 100000000001 centavos',
        { monthlyObligationsCentavos: 100_000_000_001 },
        'monthlyObligationsCentavos',
      ],
      [
        'a tenor of 1201 months',
        { requestedTenorMonths: 1201 },
        'requestedTenorMonths',
      ],
    ])('refuses %s as too large to be real', async (_label, values, field) => {
      await expectMalformed(values, field);
    });

    it('refuses a consent that is not true or false', async () => {
      await expectMalformed(
        { consentCreditBureau: 'yes' },
        'consentCreditBureau',
      );
    });

    it('refuses an applicant id that is not an id', async () => {
      const problem = expectProblem(
        await post({ applicantId: 'not-an-id', productCode: 'PL' }),
        400,
        '/problems/validation-failed',
      );

      expect(fieldsOf(problem)).toEqual(['applicantId']);
      expect(await countApplications()).toBe(0);
    });

    it('refuses a field the request does not define, such as a status', async () => {
      await expectMalformed({ status: 'SUBMITTED' }, 'status');
    });
  });

  // -------------------------------------------------------- product limits

  describe('amounts and tenors stay within the product’s limits (422)', () => {
    const expectOutsideLimits = async (
      values: Record<string, unknown>,
      fields: string[],
    ): Promise<ProblemDetails> => {
      const problem = expectProblem(
        await post(forApplicant('Maria Santos', values)),
        422,
        '/problems/outside-product-limits',
      );
      expect(fieldsOf(problem)).toEqual(fields);
      expect(await countApplications()).toBe(0);
      return problem;
    };

    it('refuses ₱19,999.99, one centavo below the minimum, and states the limit', async () => {
      const problem = await expectOutsideLimits(
        { requestedAmountCentavos: 1_999_999 },
        ['requestedAmountCentavos'],
      );

      expect(problem.errors?.[0].messages).toEqual([
        'The amount must be between ₱20,000.00 and ₱500,000.00.',
      ]);
    });

    it('refuses ₱500,000.01, one centavo above the maximum', async () => {
      await expectOutsideLimits({ requestedAmountCentavos: 50_000_001 }, [
        'requestedAmountCentavos',
      ]);
    });

    it.each([5, 37])('refuses a tenor of %d months', async (tenor) => {
      const problem = await expectOutsideLimits(
        { requestedTenorMonths: tenor },
        ['requestedTenorMonths'],
      );

      expect(problem.errors?.[0].messages).toEqual([
        'The tenor must be between 6 and 36 months.',
      ]);
    });

    it('treats an amount or a tenor of zero as outside the limits, not as malformed', async () => {
      await expectOutsideLimits({ requestedAmountCentavos: 0 }, [
        'requestedAmountCentavos',
      ]);
      await expectOutsideLimits({ requestedTenorMonths: 0 }, [
        'requestedTenorMonths',
      ]);
    });

    it('treats the largest well-formed amount and tenor as a matter for the limits', async () => {
      await expectOutsideLimits({ requestedAmountCentavos: 100_000_000_000 }, [
        'requestedAmountCentavos',
      ]);
      await expectOutsideLimits({ requestedTenorMonths: 1200 }, [
        'requestedTenorMonths',
      ]);
    });

    it('reports both when the amount and the tenor are both wrong', async () => {
      await expectOutsideLimits(
        { requestedAmountCentavos: 100, requestedTenorMonths: 60 },
        ['requestedAmountCentavos', 'requestedTenorMonths'],
      );
    });

    it('accepts the limits themselves', async () => {
      await draft(
        forApplicant('Maria Santos', {
          requestedAmountCentavos: 2_000_000,
          requestedTenorMonths: 6,
        }),
      );
      await draft(
        forApplicant('Maria Santos', {
          requestedAmountCentavos: 50_000_000,
          requestedTenorMonths: 36,
        }),
      );

      expect(await countApplications()).toBe(2);
    });

    it('refuses a change that breaks a limit, and changes nothing', async () => {
      const application = await draft(mariaComplete());

      expectProblem(
        await patch(application.id, { requestedAmountCentavos: 50_000_001 }),
        422,
        '/problems/outside-product-limits',
      );

      const stored = await readApplication(app, tokens.paolo, application.id);
      expect(stored.requestedAmountCentavos).toBe(15_000_000);
      expect(stored.history).toHaveLength(1);
    });

    it('applies the limits in force when the application is submitted', async () => {
      const application = await draft(
        forApplicant('Rafael Gomez', {
          requestedAmountCentavos: 50_000_000,
          requestedTenorMonths: 36,
          declaredMonthlyIncomeCentavos: 18_000_000,
          monthlyObligationsCentavos: 3_500_000,
          ...allConsents,
        }),
      );
      // The bank lowers the product's maximum after the draft was saved.
      await database.query(
        `UPDATE products SET max_amount_centavos = 40000000 WHERE code = 'PL'`,
      );

      try {
        const problem = expectProblem(
          await submit(application.id),
          422,
          '/problems/outside-product-limits',
        );

        expect(problem.errors).toEqual([
          {
            field: 'requestedAmountCentavos',
            messages: [
              'The amount must be between ₱20,000.00 and ₱400,000.00.',
            ],
          },
        ]);
        const stored = await readApplication(app, tokens.paolo, application.id);
        expect(stored.status).toBe('DRAFT');
      } finally {
        await database.query(
          `UPDATE products SET max_amount_centavos = 50000000 WHERE code = 'PL'`,
        );
      }
    });

    it('checks the limits in force on a real change, and not on a save that changes nothing', async () => {
      const application = await draft(
        forApplicant('Rafael Gomez', {
          requestedAmountCentavos: 50_000_000,
          requestedTenorMonths: 36,
        }),
      );
      await database.query(
        `UPDATE products SET max_amount_centavos = 40000000 WHERE code = 'PL'`,
      );

      try {
        // Saving the same values writes nothing, so there is nothing to refuse.
        const unchanged = await patch(application.id, {
          requestedAmountCentavos: 50_000_000,
          requestedTenorMonths: 36,
        }).expect(200);
        expect((unchanged.body as ApplicationView).history).toHaveLength(1);

        // Any real change is checked against today's limits, including the
        // amount that was not touched.
        const problem = expectProblem(
          await patch(application.id, { requestedTenorMonths: 24 }),
          422,
          '/problems/outside-product-limits',
        );
        expect(fieldsOf(problem)).toEqual(['requestedAmountCentavos']);
        const stored = await readApplication(app, tokens.paolo, application.id);
        expect(stored.requestedTenorMonths).toBe(36);
      } finally {
        await database.query(
          `UPDATE products SET max_amount_centavos = 50000000 WHERE code = 'PL'`,
        );
      }
    });
  });

  // ------------------------------------------------------ changing a draft

  describe('changing a draft', () => {
    it('lets a loan officer complete a partial draft', async () => {
      const application = await draft(forApplicant('Joel Reyes'));
      const values = {
        requestedAmountCentavos: 20_000_000,
        requestedTenorMonths: 36,
        declaredMonthlyIncomeCentavos: 5_600_000,
        monthlyObligationsCentavos: 600_000,
        ...allConsents,
      };
      clock.set(new Date('2026-12-01T03:00:00.000Z'));

      const response = await patch(application.id, values).expect(200);

      expect(response.body).toMatchObject({
        ...values,
        status: 'DRAFT',
        createdAt: now.toISOString(),
        updatedAt: '2026-12-01T03:00:00.000Z',
      });
    });

    it('changes only what is sent', async () => {
      const application = await draft(mariaComplete());

      const response = await patch(application.id, {
        requestedTenorMonths: 12,
      }).expect(200);

      expect(response.body).toMatchObject({
        requestedTenorMonths: 12,
        requestedAmountCentavos: 15_000_000,
        declaredMonthlyIncomeCentavos: 7_800_000,
        consentTerms: true,
      });
    });

    it('clears a value sent as null', async () => {
      const application = await draft(mariaComplete());

      await patch(application.id, { requestedTenorMonths: null }).expect(200);

      const stored = await readApplication(app, tokens.paolo, application.id);
      expect(stored.requestedTenorMonths).toBeNull();
      expect(stored.requestedAmountCentavos).toBe(15_000_000);
    });

    it('does not let the applicant be changed', async () => {
      const application = await draft(forApplicant('Maria Santos'));

      const problem = expectProblem(
        await patch(application.id, {
          applicantId: applicants['Joel Reyes'].id,
        }),
        400,
        '/problems/validation-failed',
      );

      expect(fieldsOf(problem)).toEqual(['applicantId']);
      const stored = await readApplication(app, tokens.paolo, application.id);
      expect(stored.applicant.fullName).toBe('Maria Santos');
    });

    it('refuses to change an application that has been submitted', async () => {
      const application = await draft(mariaComplete());
      await submit(application.id).expect(200);

      expectProblem(
        await patch(application.id, { requestedAmountCentavos: 10_000_000 }),
        409,
        '/problems/wrong-state',
      );

      const stored = await readApplication(app, tokens.paolo, application.id);
      expect(stored.requestedAmountCentavos).toBe(15_000_000);
    });
  });

  // ------------------------------------------------------------ submitting

  describe('submitting', () => {
    it('submits a complete draft, recording who, when and the terms version', async () => {
      const application = await draft(mariaComplete());
      clock.set(new Date('2026-12-01T02:30:00.000Z'));

      const response = await submit(application.id).expect(200);

      expect(response.body).toMatchObject({
        // Decided at once: Maria Santos is approved automatically.
        status: 'AUTO_APPROVED',
        submittedBy: { fullName: 'Paolo Tan' },
        submittedAt: '2026-12-01T02:30:00.000Z',
        termsVersion: '3.2',
      });
    });

    it('records no submitter, time or terms version on a draft, whatever is ticked', async () => {
      const application = await draft(mariaComplete());

      expect(application).toMatchObject({
        status: 'DRAFT',
        submittedBy: null,
        submittedAt: null,
        termsVersion: null,
      });
    });

    it('accepts obligations of zero as a complete answer', async () => {
      const application = await draft(
        forApplicant('Ramon Cruz', {
          requestedAmountCentavos: 5_000_000,
          requestedTenorMonths: 12,
          declaredMonthlyIncomeCentavos: 6_000_000,
          monthlyObligationsCentavos: 0,
          ...allConsents,
        }),
      );

      const response = await submit(application.id).expect(200);

      // Accepted as complete, and decided: it is no longer a draft.
      expect((response.body as ApplicationView).status).not.toBe('DRAFT');
      expect((response.body as ApplicationView).decision).not.toBeNull();
    });

    it('refuses an incomplete draft, listing exactly what is missing', async () => {
      const application = await draft(
        forApplicant('Joel Reyes', {
          requestedAmountCentavos: 20_000_000,
          monthlyObligationsCentavos: 600_000,
          consentCreditBureau: true,
          consentTerms: true,
        }),
      );

      const problem = expectProblem(
        await submit(application.id),
        422,
        '/problems/application-incomplete',
      );

      expect(fieldsOf(problem)).toEqual([
        'requestedTenorMonths',
        'declaredMonthlyIncomeCentavos',
        'consentDataProcessing',
      ]);
      const stored = await readApplication(app, tokens.paolo, application.id);
      expect(stored.status).toBe('DRAFT');
    });

    it('lists every item of an empty draft', async () => {
      const application = await draft(forApplicant('Joel Reyes'));

      const problem = expectProblem(
        await submit(application.id),
        422,
        '/problems/application-incomplete',
      );

      expect(fieldsOf(problem)).toEqual([
        'requestedAmountCentavos',
        'requestedTenorMonths',
        'declaredMonthlyIncomeCentavos',
        'monthlyObligationsCentavos',
        'consentCreditBureau',
        'consentDataProcessing',
        'consentTerms',
      ]);
    });

    it('refuses a second submission and keeps the first one’s time', async () => {
      const application = await draft(mariaComplete());
      await submit(application.id).expect(200);
      clock.set(new Date('2026-12-01T05:00:00.000Z'));

      expectProblem(await submit(application.id), 409, '/problems/wrong-state');

      const stored = await readApplication(app, tokens.paolo, application.id);
      expect(stored.submittedAt).toBe(now.toISOString());
    });

    it('lets exactly one of several simultaneous submissions succeed, every time', async () => {
      // Without the row lock in the service, every one of these succeeds and
      // each writes its own history entry. One round can pass by luck of
      // timing, so the race is run several times.
      for (let round = 0; round < 5; round++) {
        const application = await draft(mariaComplete());

        const responses = await Promise.all([
          submit(application.id),
          submit(application.id),
          submit(application.id),
          submit(application.id),
        ]);

        expect(responses.map((response) => response.status).sort()).toEqual([
          200, 409, 409, 409,
        ]);
        for (const refused of responses.filter(
          (response) => response.status === 409,
        )) {
          expect((refused.body as ProblemDetails).type).toBe(
            '/problems/wrong-state',
          );
        }
        const stored = await readApplication(app, tokens.paolo, application.id);
        expect(
          stored.history.filter(
            (entry) => entry.action === 'APPLICATION_SUBMITTED',
          ),
        ).toHaveLength(1);
        // And it was decided exactly once.
        expect(stored.decisionCount).toBe(1);
      }
    });
  });

  // --------------------------------------------------------------- reading

  describe('reading', () => {
    it('lists applications newest first, with what the list shows', async () => {
      const first = await draft(mariaComplete());
      const second = await draft(forApplicant('Joel Reyes'));

      const response = await list().expect(200);

      expect(response.body).toEqual<ApplicationSummaryView[]>([
        {
          id: second.id,
          reference: second.reference,
          status: 'DRAFT',
          applicant: {
            id: applicants['Joel Reyes'].id,
            reference: 'APL-0002',
            fullName: 'Joel Reyes',
          },
          product: { code: 'PL', name: 'Personal Loan' },
          requestedAmountCentavos: null,
          requestedTenorMonths: null,
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
        {
          id: first.id,
          reference: first.reference,
          status: 'DRAFT',
          applicant: {
            id: applicants['Maria Santos'].id,
            reference: 'APL-0001',
            fullName: 'Maria Santos',
          },
          product: { code: 'PL', name: 'Personal Loan' },
          requestedAmountCentavos: 15_000_000,
          requestedTenorMonths: 24,
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ]);
    });

    it('returns a draft unchanged after signing out and in again', async () => {
      const session = await signIn(app, 'paolo.tan');
      const created = await createApplication(
        app,
        session.token,
        forApplicant('Maria Santos', {
          requestedAmountCentavos: 15_000_000,
          requestedTenorMonths: 24,
          consentCreditBureau: true,
        }),
      );
      await http()
        .post('/api/auth/sign-out')
        .set(bearer(session.token))
        .expect(204);
      await http()
        .get(`/api/applications/${created.id}`)
        .set(bearer(session.token))
        .expect(401);

      const again = await signIn(app, 'paolo.tan');
      const reopened = await readApplication(app, again.token, created.id);

      expect(reopened).toEqual(created);
      expect(reopened.status).toBe('DRAFT');
    });

    it('answers 404 for an application that does not exist, whatever is asked of it', async () => {
      const missing = '00000000-0000-4000-8000-000000000000';

      for (const response of [
        await open(missing),
        await patch(missing, { requestedTenorMonths: 12 }),
        await submit(missing),
      ]) {
        expectProblem(response, 404, '/problems/not-found');
      }
    });

    it('refuses an application id that is not an id', async () => {
      const problem = expectProblem(
        await open('not-an-id'),
        400,
        '/problems/validation-failed',
      );

      expect(fieldsOf(problem)).toEqual(['id']);
    });
  });

  // --------------------------------------------------- only loan officers

  describe('only loan officers capture applications', () => {
    const expectNotPermitted = (response: request.Response) => {
      const problem = expectProblem(response, 403, '/problems/not-permitted');
      // A refusal carries no application data.
      expect(problem).not.toHaveProperty('reference');
      expect(Array.isArray(response.body)).toBe(false);
    };

    it('refuses an approver who tries to create an application', async () => {
      expectNotPermitted(await post(mariaComplete(), 'rina'));

      expect(await countApplications()).toBe(0);
    });

    it('refuses loan operations changing or submitting a draft, and leaves it alone', async () => {
      const application = await draft(mariaComplete());

      expectNotPermitted(
        await patch(
          application.id,
          { requestedAmountCentavos: 10_000_000 },
          'marco',
        ),
      );
      expectNotPermitted(await submit(application.id, 'marco'));

      const stored = await readApplication(app, tokens.paolo, application.id);
      expect(stored).toEqual(application);
    });

    // Loan operations may open an application from its approval onwards.
    // Before that it is not theirs to see, and the answer does not say
    // whether it exists (ADR-002 R6).
    it.each<StaffName>(['marco', 'ella'])(
      'refuses %s (loan operations) the list, and answers a draft as not found',
      async (name) => {
        const application = await draft(mariaComplete());

        expectNotPermitted(await list(name));
        const opened = await open(application.id, name);
        const missing = await open(
          '00000000-0000-4000-8000-000000000000',
          name,
        );
        expectProblem(opened, 404, '/problems/not-found');
        expect(opened.body).toEqual({
          ...(missing.body as object),
          instance: (opened.body as { instance: string }).instance,
        });
      },
    );

    it.each<StaffName>(['rina', 'ben'])(
      'refuses %s (approver) the list, and answers an application not yet recommended as not found',
      async (name) => {
        const application = await draft(mariaComplete());

        expectNotPermitted(await list(name));
        // An approver may open an application once it has a recommendation.
        // Before that it is not theirs to see, and the answer does not say
        // whether it exists (ADR-002 R6).
        const opened = await open(application.id, name);
        const missing = await open(
          '00000000-0000-4000-8000-000000000000',
          name,
        );
        const problem = expectProblem(opened, 404, '/problems/not-found');
        expect(problem).not.toHaveProperty('reference');
        expect(opened.body).toEqual({
          ...(missing.body as object),
          instance: (opened.body as { instance: string }).instance,
        });
      },
    );

    it('asks a caller with no session to sign in', async () => {
      expectProblem(
        await http().get('/api/applications'),
        401,
        '/problems/not-signed-in',
      );
      expectProblem(
        await http().post('/api/applications').send(mariaComplete()),
        401,
        '/problems/not-signed-in',
      );
      expect(await countApplications()).toBe(0);
    });
  });
});
