import type { EntityManager } from 'typeorm';
import { DataSource } from 'typeorm';
import request from 'supertest';
import type {
  ApplicantView,
  ApplicationView,
} from '../src/applications/application.types';
import {
  CaseHistoryService,
  type HistoryRecord,
} from '../src/case-history/case-history.service';
import type { ProblemDetails } from '../src/common/problem-details';
import type { ReviewReason } from '../src/review/review-reasons';
import type { ApprovalItemView } from '../src/review/review.types';
import {
  bearer,
  clearLendingData,
  createApplication,
  readApplication,
  seededApplicants,
  sendTogether,
  setNextCall,
  signInEveryone,
  STAFF,
  type StaffName,
  startApi,
  submitApplication,
  type TestApi,
  TestClock,
} from './support/api';

/** A history store that cannot store the entry for an approval. */
class HistoryThatCannotRecordApprovals extends CaseHistoryService {
  record(manager: EntityManager, entry: HistoryRecord): Promise<void> {
    if (entry.action === 'APPLICATION_APPROVED') {
      return Promise.reject(new Error('The history store is unavailable.'));
    }
    return super.record(manager, entry);
  }
}

/**
 * Specs: openspec/specs/referral-review/spec.md, and for the entries a
 * review adds to the history, openspec/specs/case-history/spec.md.
 */
describe('Referral review (HTTP, real PostgreSQL)', () => {
  // 10:00 on 1 December 2026 in the Philippines.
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

  const MISSING = '00000000-0000-4000-8000-000000000000';
  /** Why a recommendation differs from the system's. */
  const REASON = {
    reasonCode: 'RV-INCOME-VERIFIED',
    rationale: 'Six months of payslips show a steady income.',
  };
  const DECLINE = {
    reasonCode: 'RV-AFFORDABILITY',
    note: 'Obligations were understated.',
  };
  const RETURN = { note: 'Please confirm the employment date.' };
  const approvalAt = (
    amountCentavos: number,
    tenorMonths: number,
    more: object = {},
  ) => ({ outcome: 'APPROVE', amountCentavos, tenorMonths, ...more });

  const http = (on: TestApi = app) => request(on.getHttpServer());
  const act = (
    id: string,
    what: string,
    as: StaffName,
    body?: object,
    on: TestApi = app,
  ) => {
    const sending = http(on)
      .post(`/api/applications/${id}/${what}`)
      .set(bearer(tokens[as]));
    return body === undefined ? sending : sending.send(body);
  };
  const recommend = (id: string, body: object, as: StaffName = 'paolo') =>
    act(id, 'recommendation', as, body);
  const approve = (id: string, as: StaffName = 'rina', body?: object) =>
    act(id, 'approve', as, body);
  const decline = (
    id: string,
    as: StaffName = 'rina',
    body: object = DECLINE,
  ) => act(id, 'decline', as, body);
  const giveBack = (
    id: string,
    as: StaffName = 'rina',
    body: object = RETURN,
  ) => act(id, 'return', as, body);
  const escalate = (id: string, as: StaffName = 'ben', body?: object) =>
    act(id, 'escalate', as, body);
  /** The four acts of an approver, each with a well-formed request. */
  const approverActs = (id: string, as: StaffName) => [
    approve(id, as),
    decline(id, as),
    giveBack(id, as),
    escalate(id, as),
  ];
  const open = (id: string, as: StaffName) =>
    http().get(`/api/applications/${id}`).set(bearer(tokens[as]));
  const opened = async (id: string, as: StaffName) =>
    (await open(id, as).expect(200)).body as ApplicationView;
  const approvals = (as: StaffName) =>
    http().get('/api/approvals').set(bearer(tokens[as]));
  const reasons = (as: StaffName) =>
    http().get('/api/review/reason-codes').set(bearer(tokens[as]));

  /** A complete draft for a seeded applicant, with what is on file for them. */
  const draft = (name: string, amountCentavos: number, tenorMonths: number) =>
    createApplication(app, tokens.paolo, {
      applicantId: applicants[name].id,
      productCode: 'PL',
      requestedAmountCentavos: amountCentavos,
      requestedTenorMonths: tenorMonths,
      declaredMonthlyIncomeCentavos: applicants[name].monthlyIncomeCentavos,
      monthlyObligationsCentavos: applicants[name].monthlyObligationsCentavos,
      consentCreditBureau: true,
      consentDataProcessing: true,
      consentTerms: true,
    });
  const submitted = async (
    name: string,
    amountCentavos: number,
    tenorMonths: number,
  ) =>
    submitApplication(
      app,
      tokens.paolo,
      (await draft(name, amountCentavos, tenorMonths)).id,
    );
  /** Referred, 612 C; the system recommends ₱100,000.00 over 36 months. */
  const joel = () => submitted('Joel Reyes', 20_000_000, 36);
  /** Referred, 615 C; the system recommends what was applied for. */
  const nico = () => submitted('Nico Villareal', 25_000_000, 24);
  /** Referred, 707 B; the system recommends ₱300,000.00 over 36 months. */
  const rafael = () => submitted('Rafael Gomez', 50_000_000, 36);
  /** Approved automatically, 742 A. */
  const maria = () => submitted('Maria Santos', 15_000_000, 24);
  /** Declined on a sanctions match. */
  const ramon = () => submitted('Ramon Cruz', 5_000_000, 12);

  const recommended = async (
    referred: Promise<ApplicationView>,
    body: object,
  ): Promise<ApplicationView> =>
    (await recommend((await referred).id, body).expect(200))
      .body as ApplicationView;
  /** Joel Reyes recommended for ₱120,000.00 over 36 months: a counter-offer and an override. */
  const joelAt120 = () =>
    recommended(joel(), approvalAt(12_000_000, 36, REASON));
  /** Rafael Gomez recommended at the system's own terms, ₱300,000.00 over 36 months. */
  const rafaelAt300 = () => recommended(rafael(), approvalAt(30_000_000, 36));
  const joelForDecline = () =>
    recommended(joel(), { outcome: 'DECLINE', ...REASON });

  /** Makes a seeded user the recorded maker of an application's recommendation. */
  const makerIs = (applicationId: string, name: StaffName) =>
    // What was recommended cannot be changed, its maker included: a trigger
    // refuses it. The trigger is switched off for this one statement, the
    // single deliberate way to do so, which only the table's owner has.
    database.transaction(async (manager) => {
      await manager.query(
        'ALTER TABLE recommendations DISABLE TRIGGER recommendations_are_permanent',
      );
      await manager.query(
        `UPDATE recommendations
         SET recommended_by_user_id = (SELECT id FROM users WHERE username = $2)
         WHERE application_id = $1`,
        [applicationId, STAFF[name]],
      );
      await manager.query(
        'ALTER TABLE recommendations ENABLE TRIGGER recommendations_are_permanent',
      );
    });
  const count = async (
    table: 'recommendations' | 'case_history',
    applicationId?: string,
  ) =>
    Number(
      (
        await database.query<{ count: string }[]>(
          `SELECT count(*) AS count FROM ${table}${applicationId ? ' WHERE application_id = $1' : ''}`,
          applicationId ? [applicationId] : [],
        )
      )[0].count,
    );
  const statusOf = async (id: string) =>
    (
      await database.query<{ status: string }[]>(
        'SELECT status FROM applications WHERE id = $1',
        [id],
      )
    )[0].status;
  const lastEntry = async (id: string) =>
    (await readApplication(app, tokens.paolo, id)).history.at(-1)!;
  const expectProblem = (
    response: request.Response,
    status: number,
    type: string,
  ): ProblemDetails => {
    expect([response.status, (response.body as ProblemDetails).type]).toEqual([
      status,
      type,
    ]);
    expect(response.headers['content-type']).toMatch(
      /application\/problem\+json/,
    );
    return response.body as ProblemDetails;
  };
  const fieldsOf = (problem: ProblemDetails) =>
    (problem.errors ?? []).map((error) => error.field);

  // ------------------------------------------------------------ recommending

  describe('recommending on a referred application', () => {
    it('records an approval as applied for: not a counter-offer, not an override', async () => {
      const application = await nico();

      const response = await recommend(
        application.id,
        approvalAt(25_000_000, 24),
      ).expect(200);
      const after = response.body as ApplicationView;

      expect(after.status).toBe('RECOMMENDED');
      expect(after.recommendationCount).toBe(1);
      expect(after.recommendation).toMatchObject({
        sequence: 1,
        outcome: 'APPROVE',
        amountCentavos: 25_000_000,
        tenorMonths: 24,
        counterOffer: false,
        override: false,
        reason: null,
        rationale: null,
        recommendedBy: { fullName: 'Paolo Tan' },
        recommendedAt: now.toISOString(),
        escalatedBy: null,
        resolution: null,
        resolvedBy: null,
      });
    });

    it('records a counter-offer that overrides the system, with its reason and rationale', async () => {
      const after = await joelAt120();

      expect(after.status).toBe('RECOMMENDED');
      expect(after.recommendation).toMatchObject({
        outcome: 'APPROVE',
        amountCentavos: 12_000_000,
        tenorMonths: 36,
        counterOffer: true,
        override: true,
        reason: {
          code: 'RV-INCOME-VERIFIED',
          text: 'Verified income supports different terms.',
        },
        rationale: 'Six months of payslips show a steady income.',
      });
    });

    it('records a recommendation to decline, with no amount and no tenor', async () => {
      const application = await joel();

      const response = await recommend(application.id, {
        outcome: 'DECLINE',
        reasonCode: 'RV-UNVERIFIED',
        rationale: 'The employer could not be reached.',
      }).expect(200);

      expect(response.body).toMatchObject({
        status: 'RECOMMENDED',
        recommendation: {
          outcome: 'DECLINE',
          amountCentavos: null,
          tenorMonths: null,
          counterOffer: false,
          override: true,
        },
      });
    });

    it('is refused for a draft, an automatic approval, a decline and an application already recommended', async () => {
      const notReferred = [
        await draft('Joel Reyes', 20_000_000, 36),
        await maria(),
        await ramon(),
        await joelAt120(),
      ];
      const before = [
        await count('recommendations'),
        await count('case_history'),
      ];

      for (const application of notReferred) {
        expectProblem(
          await recommend(application.id, approvalAt(2_000_000, 12, REASON)),
          409,
          '/problems/wrong-state',
        );
      }

      expect([
        await count('recommendations'),
        await count('case_history'),
      ]).toEqual(before);
    });

    it('is refused for a referral made without a service, until the decision is run again', async () => {
      await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'OUTAGE');
      const application = await maria();
      expect(application.status).toBe('REFERRED');

      const problem = expectProblem(
        await recommend(application.id, approvalAt(15_000_000, 24, REASON)),
        409,
        '/problems/wrong-state',
      );

      expect(problem.detail).toContain('Run the decision again');
      expect(await statusOf(application.id)).toBe('REFERRED');
      expect(await count('recommendations')).toBe(0);
    });

    it('answers 404 for an application that does not exist, and 400 for an id that is not one', async () => {
      expectProblem(
        await recommend(MISSING, approvalAt(12_000_000, 36, REASON)),
        404,
        '/problems/not-found',
      );
      expectProblem(
        await recommend('not-an-id', approvalAt(12_000_000, 36, REASON)),
        400,
        '/problems/validation-failed',
      );
    });

    it('refuses a request that is not well formed before it looks at the application at all', async () => {
      const declineWithTerms = {
        outcome: 'DECLINE',
        amountCentavos: 12_000_000,
        ...REASON,
      };
      const aDraft = await draft('Joel Reyes', 20_000_000, 36);

      // Not "not found" and not "wrong state": the request itself is wrong.
      expectProblem(
        await recommend(MISSING, declineWithTerms),
        400,
        '/problems/validation-failed',
      );
      expectProblem(
        await recommend(aDraft.id, declineWithTerms),
        400,
        '/problems/validation-failed',
      );
      expectProblem(
        await recommend(aDraft.id, { outcome: 'APPROVE' }),
        400,
        '/problems/validation-failed',
      );
    });

    it('refuses a rationale that carries a NUL character, which the database could not store', async () => {
      const application = await joel();

      const problem = expectProblem(
        await recommend(application.id, {
          outcome: 'DECLINE',
          reasonCode: REASON.reasonCode,
          rationale: 'The employer could not be reached.\u0000',
        }),
        400,
        '/problems/validation-failed',
      );

      expect(fieldsOf(problem)).toEqual(['rationale']);
      expect(await statusOf(application.id)).toBe('REFERRED');
    });

    it('makes one recommendation when four arrive together', async () => {
      const application = await joel();

      const responses = await sendTogether(
        app,
        application.id,
        [1, 2, 3, 4].map(() =>
          recommend(application.id, approvalAt(12_000_000, 36, REASON)),
        ),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([
        200, 409, 409, 409,
      ]);
      expect(await count('recommendations', application.id)).toBe(1);
      expect(
        (
          await readApplication(app, tokens.paolo, application.id)
        ).history.filter((entry) => entry.action === 'RECOMMENDATION_MADE'),
      ).toHaveLength(1);
    });
  });

  // ------------------------------------------------------------------ terms

  describe('recommended terms stay within limits', () => {
    it('refuses terms outside the product’s limits, naming the field and the limit, and accepts the limits themselves', async () => {
      const application = await joel();

      const tooLittle = expectProblem(
        await recommend(application.id, approvalAt(1_999_999, 36, REASON)),
        422,
        '/problems/terms-not-allowed',
      );
      expect(tooLittle.errors).toEqual([
        {
          field: 'amountCentavos',
          messages: ['The amount must be between ₱20,000.00 and ₱500,000.00.'],
        },
      ]);
      for (const tenor of [5, 37]) {
        const problem = expectProblem(
          await recommend(
            application.id,
            approvalAt(10_000_000, tenor, REASON),
          ),
          422,
          '/problems/terms-not-allowed',
        );
        expect(problem.errors).toEqual([
          {
            field: 'tenorMonths',
            messages: ['The tenor must be between 6 and 36 months.'],
          },
        ]);
      }
      expect(await statusOf(application.id)).toBe('REFERRED');

      await recommend(application.id, approvalAt(2_000_000, 6, REASON)).expect(
        200,
      );
    });

    it('refuses one centavo more than was applied for, and accepts the amount applied for', async () => {
      const application = await joel();

      const problem = expectProblem(
        await recommend(application.id, approvalAt(20_000_001, 36, REASON)),
        422,
        '/problems/terms-not-allowed',
      );
      expect(problem.errors).toEqual([
        {
          field: 'amountCentavos',
          messages: [
            'The amount cannot be more than the ₱200,000.00 applied for.',
          ],
        },
      ]);

      await recommend(
        application.id,
        approvalAt(20_000_000, 36, REASON),
      ).expect(200);
    });

    it('checks the terms before the reason: a request with both wrong is told about the terms', async () => {
      const application = await joel();

      expectProblem(
        await recommend(application.id, approvalAt(20_000_001, 36)),
        422,
        '/problems/terms-not-allowed',
      );
    });

    it.each<[string, object, string]>([
      [
        'no outcome',
        { amountCentavos: 12_000_000, tenorMonths: 36 },
        'outcome',
      ],
      ['an outcome it does not know', { outcome: 'MAYBE' }, 'outcome'],
      [
        'an approval with no amount',
        { outcome: 'APPROVE', tenorMonths: 36 },
        'amountCentavos',
      ],
      [
        'an approval with no tenor',
        { outcome: 'APPROVE', amountCentavos: 12_000_000 },
        'tenorMonths',
      ],
      [
        'an amount that is a fraction of a centavo',
        approvalAt(1.5, 36),
        'amountCentavos',
      ],
      ['an amount of zero', approvalAt(0, 36), 'amountCentavos'],
      [
        'a decline that carries an amount',
        { outcome: 'DECLINE', amountCentavos: 12_000_000, ...REASON },
        'amountCentavos',
      ],
      [
        'a field it does not define, such as "override"',
        { ...approvalAt(12_000_000, 36, REASON), override: false },
        'override',
      ],
    ])('refuses %s as not well formed', async (_label, body, field) => {
      const application = await joel();

      const problem = expectProblem(
        await recommend(application.id, body),
        400,
        '/problems/validation-failed',
      );

      expect(fieldsOf(problem)).toContain(field);
      expect(await statusOf(application.id)).toBe('REFERRED');
    });
  });

  // -------------------------------------------------------------- overrides

  describe('a recommendation that differs from the system’s needs a reason', () => {
    it('refuses an override with no reason code and no rationale, naming both', async () => {
      const application = await joel();
      const entries = await count('case_history', application.id);

      const problem = expectProblem(
        await recommend(application.id, approvalAt(12_000_000, 36)),
        422,
        '/problems/override-reason-required',
      );

      expect(fieldsOf(problem)).toEqual(['reasonCode', 'rationale']);
      expect(await statusOf(application.id)).toBe('REFERRED');
      expect(await count('recommendations', application.id)).toBe(0);
      expect(await count('case_history', application.id)).toBe(entries);
    });

    it('refuses an override with only one of the two, naming only what is missing', async () => {
      const application = await joel();

      const noRationale = expectProblem(
        await recommend(
          application.id,
          approvalAt(12_000_000, 36, { reasonCode: REASON.reasonCode }),
        ),
        422,
        '/problems/override-reason-required',
      );
      const noCode = expectProblem(
        await recommend(
          application.id,
          approvalAt(12_000_000, 36, { rationale: REASON.rationale }),
        ),
        422,
        '/problems/override-reason-required',
      );

      expect(fieldsOf(noRationale)).toEqual(['rationale']);
      expect(fieldsOf(noCode)).toEqual(['reasonCode']);
    });

    it('needs no reason to agree with the system: a counter-offer that is not an override', async () => {
      const application = await joel();

      const response = await recommend(
        application.id,
        approvalAt(10_000_000, 36),
      ).expect(200);

      expect(response.body).toMatchObject({
        status: 'RECOMMENDED',
        recommendation: { counterOffer: true, override: false, reason: null },
      });
    });

    it('treats a different tenor as an override too', async () => {
      const application = await joel();

      expectProblem(
        await recommend(application.id, approvalAt(10_000_000, 24)),
        422,
        '/problems/override-reason-required',
      );
    });

    it('always needs a reason for a decline, even where the system’s terms are the ones applied for', async () => {
      const application = await nico();

      expectProblem(
        await recommend(application.id, { outcome: 'DECLINE' }),
        422,
        '/problems/override-reason-required',
      );
    });

    it('decides for itself whether it is an override: the request cannot say it is not', async () => {
      const application = await joel();

      // A caller cannot send "override: false" at all (it is not a field),
      // and leaving the reason out does not make the difference go away.
      expectProblem(
        await recommend(application.id, approvalAt(20_000_000, 36)),
        422,
        '/problems/override-reason-required',
      );
    });

    it('refuses a reason code that is not on the list, and a rationale of nine characters', async () => {
      const application = await joel();

      const unknownCode = expectProblem(
        await recommend(application.id, {
          outcome: 'DECLINE',
          reasonCode: 'BECAUSE',
          rationale: REASON.rationale,
        }),
        400,
        '/problems/validation-failed',
      );
      const tooShort = expectProblem(
        await recommend(application.id, {
          outcome: 'DECLINE',
          reasonCode: REASON.reasonCode,
          rationale: '123456789',
        }),
        400,
        '/problems/validation-failed',
      );

      expect(fieldsOf(unknownCode)).toEqual(['reasonCode']);
      expect(fieldsOf(tooShort)).toEqual(['rationale']);
    });

    it('does not count spaces around a rationale towards its ten characters', async () => {
      const application = await joel();

      expectProblem(
        await recommend(application.id, {
          outcome: 'DECLINE',
          reasonCode: REASON.reasonCode,
          rationale: '   too short      ',
        }),
        400,
        '/problems/validation-failed',
      );
    });
  });

  describe('the review reasons', () => {
    it.each<StaffName>(['paolo', 'rina'])(
      'gives %s the six codes with their sentences, in order',
      async (name) => {
        const response = await reasons(name).expect(200);

        expect(response.body as ReviewReason[]).toEqual([
          {
            code: 'RV-INCOME-VERIFIED',
            text: 'Verified income supports different terms.',
          },
          {
            code: 'RV-REPAYMENT-HISTORY',
            text: 'Repayment history with the bank supports it.',
          },
          {
            code: 'RV-AFFORDABILITY',
            text: 'Repayment capacity is weaker than the figures show.',
          },
          {
            code: 'RV-UNVERIFIED',
            text: 'Information given could not be verified.',
          },
          {
            code: 'RV-NEW-INFORMATION',
            text: 'Information the automated decision did not have.',
          },
          { code: 'RV-OTHER', text: 'Other, explained in the note.' },
        ]);
      },
    );
  });

  // -------------------------------------------------------------- authority

  describe('approvers decide within their authority', () => {
    it('lets Ben Castro approve ₱250,000.00, exactly his limit', async () => {
      const application = await recommended(nico(), approvalAt(25_000_000, 24));

      const response = await approve(application.id, 'ben').expect(200);

      expect((response.body as ApplicationView).status).toBe('APPROVED');
    });

    it('refuses Ben Castro ₱250,000.01, one centavo above it, and changes nothing', async () => {
      const application = await recommended(
        rafael(),
        approvalAt(25_000_001, 36, REASON),
      );
      const entries = await count('case_history', application.id);

      const problem = expectProblem(
        await approve(application.id, 'ben'),
        403,
        '/problems/above-authority',
      );

      expect(problem.detail).toContain('₱250,000.01');
      expect(problem.detail).toContain('₱250,000.00');
      expect(await statusOf(application.id)).toBe('RECOMMENDED');
      expect(await count('case_history', application.id)).toBe(entries);
    });

    it('refuses a decline above the approver’s authority too', async () => {
      const application = await rafaelAt300();

      expectProblem(
        await decline(application.id, 'ben'),
        403,
        '/problems/above-authority',
      );
      expect(await statusOf(application.id)).toBe('RECOMMENDED');
    });

    it('measures a recommendation to decline by the amount applied for', async () => {
      const application = await recommended(rafael(), {
        outcome: 'DECLINE',
        ...REASON,
      });

      const problem = expectProblem(
        await decline(application.id, 'ben'),
        403,
        '/problems/above-authority',
      );
      const response = await decline(application.id, 'rina').expect(200);

      expect(problem.detail).toContain('₱500,000.00');
      expect((response.body as ApplicationView).status).toBe('DECLINED');
    });
  });

  // --------------------------------------------------------------- approving

  describe('approving', () => {
    it('approves a counter-offer at its terms, at the grade and rate of the decision', async () => {
      const application = await joelAt120();

      const response = await approve(application.id, 'rina').expect(200);
      const after = response.body as ApplicationView;

      expect(after.status).toBe('APPROVED');
      expect(after.approvedTerms).toEqual({
        amountCentavos: 12_000_000,
        tenorMonths: 36,
        grade: 'C',
        monthlyRateBp: 160,
      });
      expect(after.recommendation).toMatchObject({
        resolution: 'APPROVED',
        resolvedBy: { fullName: 'Rina Aquino' },
        resolvedAt: now.toISOString(),
      });
    });

    it('gives an automatic approval the terms and the price its decision recommended', async () => {
      const application = await opened((await maria()).id, 'paolo');

      expect(application.status).toBe('AUTO_APPROVED');
      expect(application.approvedTerms).toEqual({
        amountCentavos: 15_000_000,
        tenorMonths: 24,
        grade: 'A',
        monthlyRateBp: 120,
      });
    });

    it('gives an application that is referred, recommended or declined no approved terms', async () => {
      const referred = await opened((await joel()).id, 'paolo');
      const recommendedOne = await opened((await joelAt120()).id, 'paolo');
      const declined = await opened((await ramon()).id, 'paolo');

      expect(referred.approvedTerms).toBeNull();
      expect(recommendedOne.approvedTerms).toBeNull();
      expect(declined.approvedTerms).toBeNull();
    });

    it('refuses to approve a recommendation to decline: there are no terms to approve', async () => {
      const application = await joelForDecline();

      expectProblem(
        await approve(application.id, 'rina'),
        409,
        '/problems/wrong-state',
      );
      expect(await statusOf(application.id)).toBe('RECOMMENDED');
    });

    it('refuses an approval that carries terms of its own', async () => {
      const application = await joelAt120();

      const problem = expectProblem(
        await approve(application.id, 'rina', { amountCentavos: 20_000_000 }),
        400,
        '/problems/validation-failed',
      );

      expect(fieldsOf(problem)).toEqual(['amountCentavos']);
      expect(await statusOf(application.id)).toBe('RECOMMENDED');
    });

    it('approves once when four approvals arrive together', async () => {
      const application = await joelAt120();

      const responses = await sendTogether(
        app,
        application.id,
        [1, 2, 3, 4].map(() => approve(application.id, 'rina')),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([
        200, 409, 409, 409,
      ]);
      expect(
        (
          await readApplication(app, tokens.paolo, application.id)
        ).history.filter((entry) => entry.action === 'APPLICATION_APPROVED'),
      ).toHaveLength(1);
    });
  });

  // ------------------------------------------------- declining and returning

  describe('declining and returning', () => {
    it('lets an approver decline a recommended approval, with a reason and a note', async () => {
      const application = await joelAt120();

      const response = await decline(application.id, 'rina').expect(200);
      const after = response.body as ApplicationView;

      expect(after.status).toBe('DECLINED');
      expect(after.approvedTerms).toBeNull();
      expect(after.recommendation).toMatchObject({
        resolution: 'DECLINED',
        resolvedBy: { fullName: 'Rina Aquino' },
        resolutionReason: { code: 'RV-AFFORDABILITY' },
        resolutionNote: 'Obligations were understated.',
      });
    });

    it('lets an approver confirm a recommendation to decline', async () => {
      const application = await joelForDecline();

      const response = await decline(application.id, 'rina').expect(200);

      expect((response.body as ApplicationView).status).toBe('DECLINED');
    });

    it('returns the case to the loan officer, who can recommend again: recommendation number 2', async () => {
      const application = await joelAt120();

      const returned = (await giveBack(application.id, 'rina').expect(200))
        .body as ApplicationView;
      const again = (
        await recommend(application.id, approvalAt(10_000_000, 36)).expect(200)
      ).body as ApplicationView;

      expect(returned.status).toBe('REFERRED');
      expect(again.status).toBe('RECOMMENDED');
      expect(again.recommendation).toMatchObject({
        sequence: 2,
        amountCentavos: 10_000_000,
        resolution: null,
      });
      expect(again.recommendationCount).toBe(2);
      expect(await count('recommendations', application.id)).toBe(2);
    });

    it('lets an approver return a case above his authority, recommended or escalated', async () => {
      const recommendedOne = await rafaelAt300();
      const escalated = await rafaelAt300();
      await escalate(escalated.id, 'ben').expect(200);

      const first = await giveBack(recommendedOne.id, 'ben').expect(200);
      const second = await giveBack(escalated.id, 'ben').expect(200);

      expect((first.body as ApplicationView).status).toBe('REFERRED');
      expect((second.body as ApplicationView).status).toBe('REFERRED');
    });

    it.each<[string, 'decline' | 'return', object, string]>([
      [
        'a decline with no reason',
        'decline',
        { note: DECLINE.note },
        'reasonCode',
      ],
      [
        'a decline with a reason code that is not on the list',
        'decline',
        { ...DECLINE, reasonCode: 'BECAUSE' },
        'reasonCode',
      ],
      [
        'a decline with a reason and no note',
        'decline',
        { reasonCode: DECLINE.reasonCode },
        'note',
      ],
      [
        'a decline that carries an amount',
        'decline',
        { ...DECLINE, amountCentavos: 1 },
        'amountCentavos',
      ],
      [
        'a return with a note of nine characters',
        'return',
        { note: '123456789' },
        'note',
      ],
      ['a return with nothing', 'return', {}, 'note'],
    ])('refuses %s', async (_label, what, body, field) => {
      const application = await joelAt120();

      const problem = expectProblem(
        await act(application.id, what, 'rina', body),
        400,
        '/problems/validation-failed',
      );

      expect(fieldsOf(problem)).toContain(field);
      expect(await statusOf(application.id)).toBe('RECOMMENDED');
    });
  });

  // -------------------------------------------------------------- escalating

  describe('escalating', () => {
    it('lets an approver escalate a case above his authority, and records that he did', async () => {
      const application = await rafaelAt300();

      const response = await escalate(application.id, 'ben').expect(200);
      const after = response.body as ApplicationView;

      expect(after.status).toBe('ESCALATED');
      expect(after.recommendation).toMatchObject({
        escalatedBy: { fullName: 'Ben Castro' },
        escalatedAt: now.toISOString(),
        resolution: null,
      });
    });

    it('lets an approver with enough authority decide the escalated case, and still not the one who escalated it', async () => {
      const application = await rafaelAt300();
      await escalate(application.id, 'ben').expect(200);

      expectProblem(
        await approve(application.id, 'ben'),
        403,
        '/problems/above-authority',
      );
      const response = await approve(application.id, 'rina').expect(200);
      const after = response.body as ApplicationView;

      expect(after.status).toBe('APPROVED');
      expect(after.approvedTerms).toEqual({
        amountCentavos: 30_000_000,
        tenorMonths: 36,
        grade: 'B',
        monthlyRateBp: 140,
      });
    });

    it('refuses to escalate a case that is within the caller’s authority', async () => {
      const application = await rafaelAt300();

      const problem = expectProblem(
        await escalate(application.id, 'rina'),
        409,
        '/problems/wrong-state',
      );

      expect(problem.detail).toContain('within your authority');
      expect(await statusOf(application.id)).toBe('RECOMMENDED');
    });

    it('refuses to escalate a case that is already escalated', async () => {
      const application = await rafaelAt300();
      await escalate(application.id, 'ben').expect(200);

      expectProblem(
        await escalate(application.id, 'ben'),
        409,
        '/problems/wrong-state',
      );
    });

    it('refuses an escalation that carries anything', async () => {
      const application = await rafaelAt300();

      expectProblem(
        await escalate(application.id, 'ben', { note: 'Please look at this.' }),
        400,
        '/problems/validation-failed',
      );
      expect(await statusOf(application.id)).toBe('RECOMMENDED');
    });
  });

  // ------------------------------- what an approver's act needs to start from

  describe('an approver’s act needs an application awaiting approval', () => {
    it('answers 404 for an application that does not exist and 400 for an id that is not one, for all four acts', async () => {
      for (const response of await Promise.all(approverActs(MISSING, 'rina'))) {
        expectProblem(response, 404, '/problems/not-found');
      }
      for (const response of await Promise.all(
        approverActs('not-an-id', 'rina'),
      )) {
        expectProblem(response, 400, '/problems/validation-failed');
      }
    });

    it('answers an application never recommended as not found, for all four acts', async () => {
      const neverRecommended = [await joel(), await maria()];

      for (const application of neverRecommended) {
        for (const response of await Promise.all(
          approverActs(application.id, 'rina'),
        )) {
          expect(response.body).toEqual({
            ...(expectProblem(response, 404, '/problems/not-found') as object),
          });
        }
        expect(await statusOf(application.id)).toBe(application.status);
      }
    });

    it('refuses all four acts on an application approved, declined or returned', async () => {
      const approved = await joelAt120();
      await approve(approved.id, 'rina').expect(200);
      const declined = await joelAt120();
      await decline(declined.id, 'rina').expect(200);
      const returned = await joelAt120();
      await giveBack(returned.id, 'rina').expect(200);
      const entries = await count('case_history');

      for (const application of [approved, declined, returned]) {
        // One at a time: each must find the application as the others left it.
        for (const response of [
          await approve(application.id, 'rina'),
          await decline(application.id, 'rina'),
          await giveBack(application.id, 'rina'),
          await escalate(application.id, 'rina'),
        ]) {
          expectProblem(response, 409, '/problems/wrong-state');
        }
      }

      expect(await count('case_history')).toBe(entries);
    });

    it('checks the status before the authority: an approved case is "wrong state", not "above authority"', async () => {
      const application = await rafaelAt300();
      await approve(application.id, 'rina').expect(200);

      expectProblem(
        await approve(application.id, 'ben'),
        409,
        '/problems/wrong-state',
      );
    });
  });

  // ----------------------------------------------------------- maker-checker

  describe('nobody decides their own recommendation', () => {
    it('refuses the maker of a recommendation who tries to approve it, whatever their role', async () => {
      const application = await joelAt120();
      // The seeded users each have one role, so no approver can make a
      // recommendation through the API. The rule compares user ids; to
      // reach it, an approver is written as the maker.
      await makerIs(application.id, 'rina');
      const entries = await count('case_history', application.id);

      const problem = expectProblem(
        await approve(application.id, 'rina'),
        403,
        '/problems/maker-checker',
      );

      expect(problem.detail).toContain('You made this recommendation');
      expect(await statusOf(application.id)).toBe('RECOMMENDED');
      expect(await count('case_history', application.id)).toBe(entries);
    });

    it('lets another approver approve it', async () => {
      const application = await joelAt120();
      await makerIs(application.id, 'rina');

      const response = await approve(application.id, 'ben').expect(200);

      expect((response.body as ApplicationView).status).toBe('APPROVED');
    });

    it('refuses the maker a decline, a return and an escalation too, before it looks at the authority', async () => {
      const application = await rafaelAt300();
      await makerIs(application.id, 'ben');

      // ₱300,000.00 is above Ben Castro's authority: without the maker
      // check, the decline would be answered "above authority".
      for (const response of [
        await decline(application.id, 'ben'),
        await giveBack(application.id, 'ben'),
        await escalate(application.id, 'ben'),
      ]) {
        expectProblem(response, 403, '/problems/maker-checker');
      }
      expect(await statusOf(application.id)).toBe('RECOMMENDED');
    });

    it('records on the recommendation who escalated it and who decided it', async () => {
      const application = await rafaelAt300();
      clock.set(new Date('2026-12-01T03:00:00.000Z'));
      await escalate(application.id, 'ben').expect(200);
      clock.set(new Date('2026-12-01T04:00:00.000Z'));
      await approve(application.id, 'rina').expect(200);

      const after = await readApplication(app, tokens.paolo, application.id);

      expect(after.recommendation).toMatchObject({
        recommendedBy: { fullName: 'Paolo Tan' },
        recommendedAt: now.toISOString(),
        escalatedBy: { fullName: 'Ben Castro' },
        escalatedAt: '2026-12-01T03:00:00.000Z',
        resolution: 'APPROVED',
        resolvedBy: { fullName: 'Rina Aquino' },
        resolvedAt: '2026-12-01T04:00:00.000Z',
      });
    });

    it.each([
      [
        'a change to its amount',
        'UPDATE recommendations SET amount_centavos = 49000000',
      ],
      [
        'a change to its outcome',
        `UPDATE recommendations SET outcome = 'DECLINE', amount_centavos = NULL, tenor_months = NULL`,
      ],
      [
        'a change to who made it',
        `UPDATE recommendations SET recommended_by_user_id = (SELECT id FROM users WHERE username = 'ben.castro')`,
      ],
      ['its removal', 'DELETE FROM recommendations'],
      [
        'the removal of every recommendation at once',
        'TRUNCATE recommendations',
      ],
    ])(
      'keeps what was recommended as it was: refuses %s, made directly on the stored data',
      async (_label, statement) => {
        const application = await joelAt120();
        const stored = () =>
          database.query<unknown[]>(
            'SELECT outcome, amount_centavos, tenor_months, recommended_by_user_id FROM recommendations WHERE application_id = $1',
            [application.id],
          );
        const before = await stored();

        await expect(database.query(statement)).rejects.toThrow(
          /recommendations are permanent/,
        );

        expect(await stored()).toEqual(before);
        // So what an approver approves is what the officer recommended.
        const approved = (await approve(application.id, 'rina').expect(200))
          .body as ApplicationView;
        expect(approved.approvedTerms?.amountCentavos).toBe(12_000_000);
      },
    );

    it('records an escalation, and how a recommendation ended, once each', async () => {
      const application = await rafaelAt300();
      await escalate(application.id, 'ben').expect(200);
      await approve(application.id, 'rina').expect(200);

      await expect(
        database.query(
          `UPDATE recommendations SET escalated_at = now() WHERE application_id = $1`,
          [application.id],
        ),
      ).rejects.toThrow(/an escalation is recorded once/);
      await expect(
        database.query(
          `UPDATE recommendations SET resolution = 'RETURNED', resolution_note = 'Changed afterwards.' WHERE application_id = $1`,
          [application.id],
        ),
      ).rejects.toThrow(/how one ended is recorded once/);
    });

    it('refuses an escalation written on a recommendation that has already ended', async () => {
      const application = await joelAt120();
      await approve(application.id, 'rina').expect(200);

      await expect(
        database.query(
          `UPDATE recommendations
           SET escalated_by_user_id = (SELECT id FROM users WHERE username = 'ben.castro'), escalated_at = now()
           WHERE application_id = $1`,
          [application.id],
        ),
      ).rejects.toThrow(/one that has ended cannot be escalated/);

      expect(
        await database.query(
          'SELECT escalated_by_user_id, escalated_at FROM recommendations WHERE application_id = $1',
          [application.id],
        ),
      ).toEqual([{ escalated_by_user_id: null, escalated_at: null }]);
    });

    it('is backed by the database: a recommendation cannot name its maker as the one who decided or escalated it', async () => {
      const application = await joelAt120();

      await expect(
        database.query(
          `UPDATE recommendations
           SET resolution = 'APPROVED', resolved_by_user_id = recommended_by_user_id, resolved_at = now()
           WHERE application_id = $1`,
          [application.id],
        ),
      ).rejects.toThrow('recommendations_maker_does_not_decide');
      await expect(
        database.query(
          `UPDATE recommendations
           SET escalated_by_user_id = recommended_by_user_id, escalated_at = now()
           WHERE application_id = $1`,
          [application.id],
        ),
      ).rejects.toThrow('recommendations_maker_does_not_escalate');
    });
  });

  // -------------------------------------------------------------------- roles

  describe('review is by role', () => {
    it('refuses a loan officer every approver’s act and the approvals list', async () => {
      const application = await joelAt120();

      for (const response of [
        ...(await Promise.all(approverActs(application.id, 'paolo'))),
        await approvals('paolo'),
      ]) {
        expectProblem(response, 403, '/problems/not-permitted');
      }
      expect(await statusOf(application.id)).toBe('RECOMMENDED');
    });

    it('refuses an approver who tries to recommend', async () => {
      const application = await joel();

      expectProblem(
        await recommend(application.id, approvalAt(10_000_000, 36), 'rina'),
        403,
        '/problems/not-permitted',
      );
      expect(await statusOf(application.id)).toBe('REFERRED');
    });

    it.each<StaffName>(['marco', 'ella'])(
      'refuses %s (loan operations) everything about a review',
      async (name) => {
        const referred = await joel();
        const recommendedOne = await joelAt120();

        for (const response of [
          await recommend(referred.id, approvalAt(10_000_000, 36), name),
          ...(await Promise.all(approverActs(recommendedOne.id, name))),
          await approvals(name),
          await reasons(name),
        ]) {
          expectProblem(response, 403, '/problems/not-permitted');
        }
        expect(await statusOf(recommendedOne.id)).toBe('RECOMMENDED');
      },
    );

    it('asks a caller with no session to sign in, on every review route', async () => {
      const application = await joelAt120();
      const base = `/api/applications/${application.id}`;

      for (const response of [
        await http().post(`${base}/recommendation`).send(approvalAt(1, 1)),
        await http().post(`${base}/approve`),
        await http().post(`${base}/decline`).send(DECLINE),
        await http().post(`${base}/return`).send(RETURN),
        await http().post(`${base}/escalate`),
        await http().get('/api/approvals'),
        await http().get('/api/review/reason-codes'),
      ]) {
        expectProblem(response, 401, '/problems/not-signed-in');
      }
    });

    // Spec: loan-applications, "Loan operations open an application once it
    // is approved, and not before".
    it.each<StaffName>(['marco', 'ella'])(
      'answers %s (loan operations) "not found" for a recommended application, and lets them open it once it is approved',
      async (name) => {
        const application = await joelAt120();
        const missing = await open(
          '00000000-0000-4000-8000-000000000000',
          name,
        );
        const recommended = await open(application.id, name);
        expectProblem(recommended, 404, '/problems/not-found');
        // Exactly as an application that does not exist (ADR-002 R6).
        expect(recommended.body).toEqual({
          ...(missing.body as object),
          instance: (recommended.body as { instance: string }).instance,
        });

        await approve(application.id, 'rina').expect(200);

        const approved = (await open(application.id, name).expect(200))
          .body as ApplicationView;
        expect(approved).toMatchObject({
          id: application.id,
          status: 'APPROVED',
          approvedTerms: { amountCentavos: 12_000_000, tenorMonths: 36 },
        });
      },
    );
  });

  // --------------------------------------------------------------- visibility

  describe('approvers see what has come to them', () => {
    it('lets an approver open a recommended application: applicant, values, decision, recommendation, history', async () => {
      const application = await joelAt120();

      const seen = await opened(application.id, 'rina');

      expect(seen).toMatchObject({
        status: 'RECOMMENDED',
        applicant: { fullName: 'Joel Reyes' },
        requestedAmountCentavos: 20_000_000,
        requestedTenorMonths: 36,
        decision: { outcome: 'REFER', score: 612, grade: 'C' },
        recommendation: { amountCentavos: 12_000_000, tenorMonths: 36 },
      });
      expect(seen.history.map((entry) => entry.action)).toEqual([
        'APPLICATION_CREATED',
        'APPLICATION_SUBMITTED',
        'DECISION_MADE',
        'RECOMMENDATION_MADE',
      ]);
    });

    it('shows an approver the latest decision with the application, and still not the decision routes', async () => {
      const application = await joelAt120();

      const seen = await opened(application.id, 'rina');

      expect(seen.decision?.reasons.map((reason) => reason.code)).toEqual([
        'R-THIN-FILE',
        'R-SCORE-BAND',
      ]);
      expect(seen.decision?.rules).toHaveLength(8);
      expectProblem(
        await http()
          .get(`/api/applications/${application.id}/decisions`)
          .set(bearer(tokens.rina)),
        403,
        '/problems/not-permitted',
      );
      expectProblem(
        await http()
          .post(`/api/decisions/${seen.decision!.id}/replay`)
          .set(bearer(tokens.rina)),
        403,
        '/problems/not-permitted',
      );
    });

    it('answers an application that has not been recommended as not found, exactly as one that does not exist', async () => {
      const notRecommended = [
        await draft('Joel Reyes', 20_000_000, 36),
        await joel(),
        await maria(),
        await ramon(),
      ];
      const unknown = await open(MISSING, 'rina');
      expectProblem(unknown, 404, '/problems/not-found');

      for (const application of notRecommended) {
        const response = await open(application.id, 'rina');

        expectProblem(response, 404, '/problems/not-found');
        // Nothing in the answer says that this one exists.
        expect({ ...response.body, instance: '' }).toEqual({
          ...unknown.body,
          instance: '',
        });
      }
    });

    it('keeps a returned recommendation on the application, marked as returned', async () => {
      const application = await joelAt120();
      await giveBack(application.id, 'rina').expect(200);

      for (const name of ['paolo', 'rina'] as const) {
        expect(await opened(application.id, name)).toMatchObject({
          status: 'REFERRED',
          recommendationCount: 1,
          recommendation: {
            sequence: 1,
            resolution: 'RETURNED',
            resolvedBy: { fullName: 'Rina Aquino' },
            resolutionNote: 'Please confirm the employment date.',
          },
        });
      }
    });

    it('lists what awaits an approver, in the order it was recommended, with what each approver may do', async () => {
      const first = await joelAt120();
      clock.set(new Date('2026-12-01T02:10:00.000Z'));
      const second = await rafaelAt300();
      clock.set(new Date('2026-12-01T02:20:00.000Z'));
      // An escalation does not move a case down the list.
      await escalate(second.id, 'ben').expect(200);
      await nico();
      await maria();

      const forBen = (await approvals('ben').expect(200))
        .body as ApprovalItemView[];
      const forRina = (await approvals('rina').expect(200))
        .body as ApprovalItemView[];

      expect(forBen.map((item) => item.id)).toEqual([first.id, second.id]);
      expect(forRina.map((item) => item.id)).toEqual([first.id, second.id]);
      expect(forBen[0]).toMatchObject({
        reference: first.reference,
        status: 'RECOMMENDED',
        applicant: { fullName: 'Joel Reyes' },
        recommendation: {
          outcome: 'APPROVE',
          amountCentavos: 12_000_000,
          tenorMonths: 36,
          counterOffer: true,
          override: true,
          recommendedBy: { fullName: 'Paolo Tan' },
        },
        amountAtStakeCentavos: 12_000_000,
        withinAuthority: true,
        ownRecommendation: false,
      });
      expect(forBen[1]).toMatchObject({
        status: 'ESCALATED',
        amountAtStakeCentavos: 30_000_000,
        withinAuthority: false,
      });
      expect(forRina.map((item) => item.withinAuthority)).toEqual([true, true]);
    });

    it('orders two cases recommended at the same moment by their reference', async () => {
      // The clock does not move between them. The one with the later
      // reference is recommended first, so that the order in which the rows
      // were last written is not the order of the references: without the
      // tie-break the list would come back the other way round.
      const first = await joel();
      const second = await rafael();
      await recommend(second.id, approvalAt(30_000_000, 36)).expect(200);
      await recommend(first.id, approvalAt(12_000_000, 36, REASON)).expect(200);

      const list = (await approvals('rina').expect(200))
        .body as ApprovalItemView[];

      expect(first.reference < second.reference).toBe(true);
      expect(
        list.map((item) => [item.reference, item.recommendation.recommendedAt]),
      ).toEqual([
        [first.reference, now.toISOString()],
        [second.reference, now.toISOString()],
      ]);
    });

    it('says so in the list when a case is the caller’s own recommendation', async () => {
      const application = await joelAt120();
      await makerIs(application.id, 'rina');

      const forRina = (await approvals('rina').expect(200))
        .body as ApprovalItemView[];
      const forBen = (await approvals('ben').expect(200))
        .body as ApprovalItemView[];

      expect(forRina[0].ownRecommendation).toBe(true);
      expect(forBen[0].ownRecommendation).toBe(false);
    });

    it('takes a decided application off the list, and still lets the approver open it', async () => {
      const application = await joelAt120();
      await approve(application.id, 'rina').expect(200);

      const list = (await approvals('rina').expect(200))
        .body as ApprovalItemView[];
      const seen = await opened(application.id, 'rina');

      expect(list).toEqual([]);
      expect(seen.status).toBe('APPROVED');
    });
  });

  // ------------------------------------------------ what the caller may do

  describe('the application states what the caller may do', () => {
    const NOTHING = { actions: [], blocked: null, authority: null };

    it('offers a loan officer RECOMMEND on a referral, and nothing once it is recommended', async () => {
      const referred = await joel();
      const recommendedOne = await joelAt120();

      expect(referred.review).toEqual({ ...NOTHING, actions: ['RECOMMEND'] });
      expect(recommendedOne.review).toEqual(NOTHING);
    });

    it('offers a loan officer no review action on a referral made without a service, and says the decision can be run', async () => {
      await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'OUTAGE');

      const application = await maria();

      expect(application.review).toEqual(NOTHING);
      expect(application.canRunDecision).toBe(true);
    });

    it('offers an approver within authority APPROVE, DECLINE and RETURN, with the amount against the limit', async () => {
      const application = await joelAt120();

      expect((await opened(application.id, 'rina')).review).toEqual({
        actions: ['APPROVE', 'DECLINE', 'RETURN'],
        blocked: null,
        authority: { amountCentavos: 12_000_000, limitCentavos: 100_000_000 },
      });
    });

    it('offers an approver above authority ESCALATE and RETURN, and after the escalation RETURN only', async () => {
      const application = await rafaelAt300();
      const aboveHisAuthority = {
        blocked: 'ABOVE_AUTHORITY',
        authority: { amountCentavos: 30_000_000, limitCentavos: 25_000_000 },
      };

      const before = await opened(application.id, 'ben');
      const escalated = (await escalate(application.id, 'ben').expect(200))
        .body as ApplicationView;

      expect(before.review).toEqual({
        actions: ['ESCALATE', 'RETURN'],
        ...aboveHisAuthority,
      });
      expect(escalated.review).toEqual({
        actions: ['RETURN'],
        ...aboveHisAuthority,
      });
    });

    it('does not offer APPROVE on a recommendation to decline', async () => {
      const application = await joelForDecline();

      expect((await opened(application.id, 'rina')).review).toMatchObject({
        actions: ['DECLINE', 'RETURN'],
        blocked: null,
      });
    });

    it('offers the maker of the recommendation nothing, and says why', async () => {
      const application = await joelAt120();
      await makerIs(application.id, 'rina');

      expect((await opened(application.id, 'rina')).review).toMatchObject({
        actions: [],
        blocked: 'OWN_RECOMMENDATION',
      });
    });

    it('offers only what the API then allows: every act offered succeeds or is refused for another reason than the role', async () => {
      const application = await rafaelAt300();
      const offered = (await opened(application.id, 'ben')).review.actions;

      // Not offered, and refused.
      expectProblem(
        await approve(application.id, 'ben'),
        403,
        '/problems/above-authority',
      );
      expectProblem(
        await decline(application.id, 'ben'),
        403,
        '/problems/above-authority',
      );
      // Offered, and allowed.
      expect(offered).toEqual(['ESCALATE', 'RETURN']);
      await escalate(application.id, 'ben').expect(200);
      await giveBack(application.id, 'ben').expect(200);
    });
  });

  // ------------------------------------------------------------- the history

  describe('review acts in the case history', () => {
    it('records a recommendation as applied for', async () => {
      const application = await recommended(nico(), approvalAt(25_000_000, 24));

      expect(await lastEntry(application.id)).toMatchObject({
        action: 'RECOMMENDATION_MADE',
        actor: { name: 'Paolo Tan', role: 'LOAN_OFFICER' },
        fromStatus: 'REFERRED',
        toStatus: 'RECOMMENDED',
        simulated: false,
        summary:
          'Recommended approval of ₱250,000.00 over 24 months, as applied for.',
        occurredAt: now.toISOString(),
      });
    });

    it('records an override with its reason and rationale', async () => {
      const application = await joelAt120();

      expect((await lastEntry(application.id)).summary).toBe(
        "Recommended approval of ₱120,000.00 over 36 months, a counter-offer to the ₱200,000.00 over 36 months applied for. This differs from the system's recommendation of ₱100,000.00 over 36 months. Reason: Verified income supports different terms. Rationale: Six months of payslips show a steady income.",
      );
    });

    it('records a recommendation to decline', async () => {
      const application = await recommended(joel(), {
        outcome: 'DECLINE',
        reasonCode: 'RV-UNVERIFIED',
        rationale: 'The employer could not be reached.',
      });

      expect((await lastEntry(application.id)).summary).toBe(
        "Recommended that the application be declined. This differs from the system's recommendation of ₱100,000.00 over 36 months. Reason: Information given could not be verified. Rationale: The employer could not be reached.",
      );
    });

    it('records an approval with the authority it was made under', async () => {
      const application = await joelAt120();
      await approve(application.id, 'rina').expect(200);

      expect(await lastEntry(application.id)).toMatchObject({
        action: 'APPLICATION_APPROVED',
        actor: { name: 'Rina Aquino', role: 'APPROVER' },
        fromStatus: 'RECOMMENDED',
        toStatus: 'APPROVED',
        summary:
          'Approved ₱120,000.00 over 36 months at 1.60% a month (grade C), within an authority of ₱1,000,000.00. Recommended by Paolo Tan.',
      });
    });

    it('records a decline by an approver with its reason and note', async () => {
      const application = await joelAt120();
      await decline(application.id, 'rina').expect(200);

      expect(await lastEntry(application.id)).toMatchObject({
        action: 'APPLICATION_DECLINED',
        fromStatus: 'RECOMMENDED',
        toStatus: 'DECLINED',
        summary:
          'Declined the application. Reason: Repayment capacity is weaker than the figures show. Note: Obligations were understated.',
      });
    });

    it('records a return with its note', async () => {
      const application = await joelAt120();
      await giveBack(application.id, 'rina').expect(200);

      expect(await lastEntry(application.id)).toMatchObject({
        action: 'APPLICATION_RETURNED',
        fromStatus: 'RECOMMENDED',
        toStatus: 'REFERRED',
        summary:
          'Returned the application to the loan officer. Note: Please confirm the employment date.',
      });
    });

    it('records an escalation with both amounts, and the approval that follows from the escalated status', async () => {
      const application = await rafaelAt300();
      await escalate(application.id, 'ben').expect(200);
      const escalation = await lastEntry(application.id);
      await approve(application.id, 'rina').expect(200);

      expect(escalation).toMatchObject({
        action: 'APPLICATION_ESCALATED',
        actor: { name: 'Ben Castro', role: 'APPROVER' },
        fromStatus: 'RECOMMENDED',
        toStatus: 'ESCALATED',
        summary:
          'Escalated the application: ₱300,000.00 is above an authority of ₱250,000.00.',
      });
      expect(await lastEntry(application.id)).toMatchObject({
        action: 'APPLICATION_APPROVED',
        fromStatus: 'ESCALATED',
        toStatus: 'APPROVED',
      });
    });

    it('saves an act and its entry together: without the entry, nothing is approved', async () => {
      const application = await joelAt120();
      const broken = await startApi({
        clock,
        overrides: [
          {
            provide: CaseHistoryService,
            useClass: HistoryThatCannotRecordApprovals,
          },
        ],
      });
      try {
        const response = await act(
          application.id,
          'approve',
          'rina',
          undefined,
          broken,
        );

        expect(response.status).toBe(500);
      } finally {
        await broken.close();
      }

      const after = await readApplication(app, tokens.paolo, application.id);
      expect(after.status).toBe('RECOMMENDED');
      expect(after.approvedTerms).toBeNull();
      expect(after.recommendation?.resolution).toBeNull();
    });
  });
});
