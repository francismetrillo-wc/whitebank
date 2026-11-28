import { FRAUD_CHECK_PORT, type FraudCheckPort } from '@whitebank/contracts';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  ApplicantView,
  ApplicationView,
} from '../src/applications/application.types';
import type { ReplayView } from '../src/decisioning/decision.views';
import {
  bearer,
  clearLendingData,
  createApplication,
  readApplication,
  seededApplicants,
  signInEveryone,
  type StaffName,
  startApi,
  submitApplication,
  type TestApi,
  TestClock,
  withShortWait,
} from './support/api';
import {
  mariaFromApp,
  sendFromApp,
  startEditionTwo,
  stopEditionTwo,
} from './support/edition-two';
import {
  type OutsideServices,
  startOutside,
  startOutsideServices,
} from './support/outside-services';

/**
 * Policy version 2 in edition 2.0: the fraud check and the income check,
 * with the real simulated services behind the adapters. HTTP, real
 * PostgreSQL, and the customer profile service and the fraud check each
 * running as a process of its own.
 *
 * Spec: openspec/changes/add-borrower-journey/specs/credit-decision and
 * case-history ("A decision's entry names the policy that made it").
 */
describe('Policy version 2 in edition 2.0 (HTTP, real PostgreSQL, real outside services)', () => {
  const now = new Date('2026-12-01T02:00:00.000Z');
  let outside: OutsideServices;
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  let applicants: Record<string, ApplicantView>;

  const http = (target: TestApi = app) => request(target.getHttpServer());
  const codes = (application: ApplicationView) =>
    (application.decision?.reasons ?? []).map((reason) => reason.code);
  const ruleOf = (application: ApplicationView, id: string) =>
    application.decision?.rules.find((rule) => rule.id === id);

  /** Submits an application for a seeded applicant, as Paolo Tan. */
  const submitted = async (
    name: string,
    values: Record<string, unknown> = {},
    target: TestApi = app,
    token: string = tokens.paolo,
  ): Promise<ApplicationView> => {
    const applicant = applicants[name];
    const draft = await createApplication(target, token, {
      applicantId: applicant.id,
      productCode: 'PL',
      requestedAmountCentavos: 15_000_000,
      requestedTenorMonths: 24,
      declaredMonthlyIncomeCentavos: applicant.monthlyIncomeCentavos,
      monthlyObligationsCentavos: applicant.monthlyObligationsCentavos,
      consentCreditBureau: true,
      consentDataProcessing: true,
      consentTerms: true,
      ...values,
    });
    return submitApplication(target, token, draft.id);
  };
  const maria = (values: Record<string, unknown> = {}) =>
    submitted('Maria Santos', values);
  const runAgain = async (id: string): Promise<ApplicationView> =>
    (
      await http()
        .post(`/api/applications/${id}/decision`)
        .set(bearer(tokens.paolo))
        .expect(200)
    ).body as ApplicationView;
  const replay = async (recordId: string): Promise<ReplayView> =>
    (
      await http()
        .post(`/api/decisions/${recordId}/replay`)
        .set(bearer(tokens.paolo))
        .expect(200)
    ).body as ReplayView;

  beforeAll(async () => {
    outside = await startOutsideServices();
    app = await startEditionTwo({
      clock: new TestClock(now),
      env: outside.env,
    });
    database = app.get(DataSource);
    tokens = await signInEveryone(app);
    applicants = await seededApplicants(app, tokens.paolo);
  });

  beforeEach(async () => {
    await clearLendingData(app);
    await outside.answerNormally();
  });

  afterAll(async () => {
    await stopEditionTwo(app);
    await outside.stop();
  });

  // ------------------------------------------------------- version 2 decides

  describe('version 2 decides in edition 2.0', () => {
    it('Maria Santos is approved under version 2, with the two new rules not triggered', async () => {
      const application = await maria();

      expect(application.status).toBe('AUTO_APPROVED');
      expect(application.decision).toMatchObject({
        policyVersion: 'v2',
        outcome: 'APPROVE',
        score: 742,
        grade: 'A',
        reasons: [],
        recommendedTerms: { amountCentavos: 15_000_000, tenorMonths: 24 },
        pricing: { grade: 'A', monthlyRateBp: 120 },
      });
      expect(ruleOf(application, 'FRAUD_FLAG')?.result).toBe('NOT_TRIGGERED');
      expect(ruleOf(application, 'INCOME_MISMATCH')?.result).toBe(
        'NOT_TRIGGERED',
      );
    });

    it('the seeded applicants come out as they do under version 1', async () => {
      // The same applications, decided by an edition 1.0 system on the same
      // day, give what version 1 gives.
      const one = await startApi({ clock: new TestClock(now) });
      const asked: [string, Record<string, unknown>][] = [
        [
          'Joel Reyes',
          { requestedAmountCentavos: 20_000_000, requestedTenorMonths: 36 },
        ],
        [
          'Ramon Cruz',
          { requestedAmountCentavos: 5_000_000, requestedTenorMonths: 12 },
        ],
        ['Nico Villareal', {}],
        [
          'Rafael Gomez',
          { requestedAmountCentavos: 50_000_000, requestedTenorMonths: 36 },
        ],
      ];
      try {
        const oneToken = (await signInEveryone(one)).paolo;
        for (const [name, values] of asked) {
          const underOne = await submitted(name, values, one, oneToken);
          const underTwo = await submitted(name, values);

          expect(underOne.decision?.policyVersion).toBe('v1');
          expect(underTwo.decision?.policyVersion).toBe('v2');
          expect([name, underTwo.status]).toEqual([name, underOne.status]);
          expect(underTwo.decision).toMatchObject({
            outcome: underOne.decision?.outcome,
            score: underOne.decision?.score,
            grade: underOne.decision?.grade,
            reasons: underOne.decision?.reasons,
            recommendedTerms: underOne.decision?.recommendedTerms,
            pricing: underOne.decision?.pricing,
          });
        }
      } finally {
        await one.close();
      }
    });

    it('a version 2 record replays, under version 2', async () => {
      const application = await maria();

      const replayed = await replay(application.decision!.id);

      expect(replayed).toMatchObject({ policyVersion: 'v2', matches: true });
    });

    it('a version 1 record replays under version 1 in an edition 2.0 system', async () => {
      // Made by a system running as edition 1.0, on this same database...
      const one = await startApi({ clock: new TestClock(now) });
      let recordId: string;
      try {
        const made = await submitted(
          'Maria Santos',
          {},
          one,
          (await signInEveryone(one)).paolo,
        );
        expect(made.decision?.policyVersion).toBe('v1');
        recordId = made.decision!.id;
      } finally {
        await one.close();
      }

      // ...and replayed by the system running as edition 2.0.
      const replayed = await replay(recordId);

      expect(replayed).toMatchObject({ policyVersion: 'v1', matches: true });
      expect(replayed.replayed.policyVersion).toBe('v1');
    });

    it('the decision’s history entry names the version that made it', async () => {
      const application = await maria();
      const entry = application.history.find(
        (one) => one.action === 'DECISION_MADE',
      );

      expect(entry?.actor.name).toBe('System');
      expect(entry?.simulated).toBe(true);
      expect(entry?.summary).toMatch(
        /^Policy v2 approved the application automatically\./,
      );
    });

    it('an application from the app is decided under version 2 too', async () => {
      const response = await sendFromApp(
        app,
        'key-maria-v2',
        mariaFromApp(),
      ).expect(201);
      const opened = await readApplication(
        app,
        tokens.paolo,
        (response.body as { id: string }).id,
      );

      expect(opened.decision).toMatchObject({
        policyVersion: 'v2',
        outcome: 'APPROVE',
        score: 742,
      });
    });
  });

  // ------------------------------------------------------------- the fraud check

  describe('the fraud check', () => {
    it('a clear answer is stored in the record’s inputs, labelled simulated', async () => {
      const application = await maria();

      expect(application.decision?.inputs.fraud).toEqual({
        status: 'ANSWERED',
        answer: {
          provider: { provider: 'simulated-fraud-check', mode: 'simulated' },
          flagged: false,
        },
      });
    });

    it('a flagged applicant is referred, with the score and one code', async () => {
      const flagging: FraudCheckPort = {
        check: () =>
          Promise.resolve({
            provider: { provider: 'test-fraud-check', mode: 'simulated' },
            flagged: true,
          }),
      };
      const withFlag = await startEditionTwo({
        clock: new TestClock(now),
        env: outside.env,
        overrides: [{ provide: FRAUD_CHECK_PORT, useValue: flagging }],
      });
      try {
        const application = await submitted(
          'Maria Santos',
          {},
          withFlag,
          (await signInEveryone(withFlag)).paolo,
        );

        expect(application.status).toBe('REFERRED');
        expect(application.decision).toMatchObject({
          outcome: 'REFER',
          complete: true,
          score: 742,
          grade: 'A',
        });
        expect(codes(application)).toEqual(['R-FRAUD-FLAG']);
        expect(ruleOf(application, 'FRAUD_FLAG')).toMatchObject({
          result: 'TRIGGERED',
          value: 'Flagged',
        });
      } finally {
        await withFlag.close();
      }
    });

    it('an outage refers Maria Santos without a score, and the decision is run again once it is back', async () => {
      await outside.fraudCheck.setNextCall('OUTAGE');

      const referred = await maria();

      expect(referred.status).toBe('REFERRED');
      expect(referred.decision).toMatchObject({
        outcome: 'REFER',
        complete: false,
        score: null,
      });
      expect(codes(referred)).toEqual(['R-FRAUD-UNAVAILABLE']);
      expect(referred.decision?.inputs.fraud).toEqual({
        status: 'UNAVAILABLE',
        reason: 'OUTAGE',
      });
      expect(referred.canRunDecision).toBe(true);

      const again = await runAgain(referred.id);

      expect(again.status).toBe('AUTO_APPROVED');
      expect(again.decision).toMatchObject({ score: 742, complete: true });
      expect(again.decisionCount).toBe(2);
    });

    it('a fraud check that stays silent refers the same way, after the waiting time', async () => {
      await outside.fraudCheck.setNextCall('TIMEOUT');

      const referred = await withShortWait(app, () => maria());

      expect(referred.status).toBe('REFERRED');
      expect(codes(referred)).toEqual(['R-FRAUD-UNAVAILABLE']);
      expect(referred.decision?.inputs.fraud).toEqual({
        status: 'UNAVAILABLE',
        reason: 'TIMEOUT',
      });
    });

    it('a knockout still declines during an outage: Ramon Cruz, for sanctions alone', async () => {
      await outside.fraudCheck.setNextCall('OUTAGE');

      const declined = await submitted('Ramon Cruz', {
        requestedAmountCentavos: 5_000_000,
        requestedTenorMonths: 12,
      });

      expect(declined.status).toBe('DECLINED');
      expect(codes(declined)).toEqual(['K-SANCTIONS']);
    });
  });

  // ------------------------------------------------------------ the income check

  describe('the income check', () => {
    it('the income on file is stored in the record’s inputs, labelled simulated, and nothing else of the profile', async () => {
      const application = await maria();

      expect(application.decision?.inputs.incomeOnFile).toEqual({
        status: 'ANSWERED',
        answer: {
          provider: {
            provider: 'simulated-customer-profile',
            mode: 'simulated',
          },
          monthlyIncomeCentavos: 7_800_000,
        },
      });
    });

    it('exactly 10% above the income on file passes', async () => {
      const application = await maria({
        declaredMonthlyIncomeCentavos: 8_580_000,
      });

      expect(application.status).toBe('AUTO_APPROVED');
      expect(ruleOf(application, 'INCOME_MISMATCH')?.result).toBe(
        'NOT_TRIGGERED',
      );
    });

    it('one centavo more refers, with the score, the grade and one code, and both incomes on the rule', async () => {
      const application = await maria({
        declaredMonthlyIncomeCentavos: 8_580_001,
      });

      expect(application.status).toBe('REFERRED');
      expect(application.decision).toMatchObject({ score: 742, grade: 'A' });
      expect(codes(application)).toEqual(['R-INCOME-MISMATCH']);
      expect(application.decision?.reasons[0].text).toBe(
        'Declared income is more than 10% above the income on file.',
      );
      expect(ruleOf(application, 'INCOME_MISMATCH')).toMatchObject({
        result: 'TRIGGERED',
        value: '₱85,800.01 declared against ₱78,000.00 on file',
      });
    });

    it('a lower declared income passes', async () => {
      const application = await maria({
        declaredMonthlyIncomeCentavos: 7_000_000,
      });

      expect(application.status).toBe('AUTO_APPROVED');
      expect(ruleOf(application, 'INCOME_MISMATCH')?.result).toBe(
        'NOT_TRIGGERED',
      );
    });

    it('a customer profile outage refers, with its own code, and the decision is run again once it is back', async () => {
      await outside.customerProfile.setNextCall('OUTAGE');

      const referred = await maria();

      expect(referred.status).toBe('REFERRED');
      expect(referred.decision).toMatchObject({ complete: false, score: null });
      expect(codes(referred)).toEqual(['R-PROFILE-UNAVAILABLE']);

      expect((await runAgain(referred.id)).status).toBe('AUTO_APPROVED');
    });

    it('a customer profile service that stays silent refers the same way', async () => {
      await outside.customerProfile.setNextCall('TIMEOUT');

      const referred = await withShortWait(app, () => maria());

      expect(codes(referred)).toEqual(['R-PROFILE-UNAVAILABLE']);
      expect(referred.decision?.inputs.incomeOnFile).toEqual({
        status: 'UNAVAILABLE',
        reason: 'TIMEOUT',
      });
    });

    it('a profile service that does not know the customer is treated as no answer', async () => {
      // A customer profile service whose data holds no CUS-0005.
      const state = outside.customerProfile.readState<{
        customers: { customerReference: string }[];
      }>()!;
      state.customers = state.customers.filter(
        (customer) => customer.customerReference !== 'CUS-0005',
      );
      const without = await startOutside('customer-profile', { state });
      const system = await startEditionTwo({
        clock: new TestClock(now),
        env: { ...outside.env, CUSTOMER_PROFILE_URL: without.url },
      });
      try {
        const application = await submitted(
          'Rafael Gomez',
          { requestedAmountCentavos: 20_000_000 },
          system,
          (await signInEveryone(system)).paolo,
        );

        expect(application.status).toBe('REFERRED');
        expect(codes(application)).toEqual(['R-PROFILE-UNAVAILABLE']);
        expect(application.decision?.inputs.incomeOnFile).toEqual({
          status: 'UNAVAILABLE',
          reason: 'ERROR',
        });
      } finally {
        await system.close();
        await without.stop();
      }
    });
  });

  it('both outside services down at once: two codes, in order', async () => {
    await outside.fraudCheck.setNextCall('OUTAGE');
    await outside.customerProfile.setNextCall('OUTAGE');

    const referred = await maria();

    expect(codes(referred)).toEqual([
      'R-FRAUD-UNAVAILABLE',
      'R-PROFILE-UNAVAILABLE',
    ]);
  });

  it('the decision record cannot be changed, as before', async () => {
    const application = await maria();

    await expect(
      database.query(
        `UPDATE decision_records SET outcome = 'DECLINE' WHERE id = $1`,
        [application.decision!.id],
      ),
    ).rejects.toThrow();
  });
});

/** Edition 1.0 asks neither service and decides with version 1. */
describe('Edition 1.0 decides with version 1 and asks no outside service (HTTP, real PostgreSQL)', () => {
  it('Maria Santos’s record names v1 and holds no fraud answer and no income on file', async () => {
    const app = await startApi({
      clock: new TestClock(new Date('2026-12-01T02:00:00.000Z')),
    });
    try {
      await clearLendingData(app);
      const tokens = await signInEveryone(app);
      const applicants = await seededApplicants(app, tokens.paolo);
      const maria = applicants['Maria Santos'];
      const draft = await createApplication(app, tokens.paolo, {
        applicantId: maria.id,
        productCode: 'PL',
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
        // Far above the income on file: edition 1.0 has no income check.
        declaredMonthlyIncomeCentavos: 15_600_000,
        monthlyObligationsCentavos: maria.monthlyObligationsCentavos,
        consentCreditBureau: true,
        consentDataProcessing: true,
        consentTerms: true,
      });
      const application = await submitApplication(app, tokens.paolo, draft.id);

      expect(application.status).toBe('AUTO_APPROVED');
      expect(application.decision?.policyVersion).toBe('v1');
      expect(application.decision?.inputs).not.toHaveProperty('fraud');
      expect(application.decision?.inputs).not.toHaveProperty('incomeOnFile');
      expect(application.decision?.rules.map((rule) => rule.id)).not.toContain(
        'INCOME_MISMATCH',
      );
      await clearLendingData(app);
    } finally {
      await app.close();
    }
  });
});
