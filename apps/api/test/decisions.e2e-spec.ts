import {
  CREDIT_BUREAU_PORT,
  ProviderUnavailableError,
} from '@whitebank/contracts';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  ApplicantView,
  ApplicationView,
} from '../src/applications/application.types';
import {
  CaseHistoryService,
  type HistoryRecord,
} from '../src/case-history/case-history.service';
import type { ProblemDetails } from '../src/common/problem-details';
import type {
  DecisionView,
  ReplayView,
} from '../src/decisioning/decision.views';
import { PolicyRegistry } from '../src/decisioning/policy/policy-registry';
import { POLICY_V1 } from '../src/decisioning/policy/policy-v1';
import type { Policy } from '../src/decisioning/policy/policy.types';
import { reason } from '../src/decisioning/policy/reason-codes';
import { SIMULATED_BUREAU_FILES } from '../src/simulators/simulated-files';
import type { EntityManager } from 'typeorm';
import {
  bearer,
  clearLendingData,
  createApplication,
  readApplication,
  seededApplicants,
  setNextCall,
  signIn,
  signInEveryone,
  STAFF,
  type StaffName,
  startApi,
  submitApplication,
  type TestApi,
  TestClock,
  withShortWait,
} from './support/api';

/** A history store that cannot store the entry for a decision. Everything else works. */
class HistoryThatCannotRecordDecisions extends CaseHistoryService {
  record(manager: EntityManager, entry: HistoryRecord): Promise<void> {
    if (entry.action === 'DECISION_MADE') {
      return Promise.reject(new Error('The history store is unavailable.'));
    }
    return super.record(manager, entry);
  }
}

/** A later policy, made current: it refers what v1 would approve. */
const POLICY_V2: Policy = {
  version: 'v2',
  decide(inputs) {
    const v1 = POLICY_V1.decide(inputs);
    return v1.outcome === 'APPROVE'
      ? {
          ...v1,
          policyVersion: 'v2',
          outcome: 'REFER',
          reasons: [reason('R-SCORE-BAND')],
        }
      : { ...v1, policyVersion: 'v2' };
  },
};
class RegistryWithV2Current extends PolicyRegistry {
  constructor() {
    super();
    this.versions.set(POLICY_V2.version, POLICY_V2);
  }
  current(): Policy {
    return POLICY_V2;
  }
}

/**
 * Specs: openspec/specs/credit-decision/spec.md, and for the entries a
 * decision adds to the history, openspec/specs/case-history/spec.md.
 */
describe('Credit decisions (HTTP, real PostgreSQL)', () => {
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

  const http = (on: TestApi = app) => request(on.getHttpServer());
  const runDecision = (
    id: string,
    as: StaffName = 'paolo',
    on: TestApi = app,
  ) =>
    http(on).post(`/api/applications/${id}/decision`).set(bearer(tokens[as]));
  const listDecisions = (id: string, as: StaffName = 'paolo') =>
    http().get(`/api/applications/${id}/decisions`).set(bearer(tokens[as]));
  const replay = (
    recordId: string,
    as: StaffName = 'paolo',
    on: TestApi = app,
  ) =>
    http(on).post(`/api/decisions/${recordId}/replay`).set(bearer(tokens[as]));

  /** A complete application for a seeded applicant, with what is on file for them. */
  const complete = (
    name: string,
    amountCentavos: number,
    tenorMonths: number,
    changes: Record<string, unknown> = {},
  ) => ({
    applicantId: applicants[name].id,
    productCode: 'PL',
    requestedAmountCentavos: amountCentavos,
    requestedTenorMonths: tenorMonths,
    declaredMonthlyIncomeCentavos: applicants[name].monthlyIncomeCentavos,
    monthlyObligationsCentavos: applicants[name].monthlyObligationsCentavos,
    consentCreditBureau: true,
    consentDataProcessing: true,
    consentTerms: true,
    ...changes,
  });
  const draft = (
    name: string,
    amountCentavos: number,
    tenorMonths: number,
    changes: Record<string, unknown> = {},
  ) =>
    createApplication(
      app,
      tokens.paolo,
      complete(name, amountCentavos, tenorMonths, changes),
    );
  /** Created and submitted, so decided. */
  const decided = async (
    name: string,
    amountCentavos: number,
    tenorMonths: number,
    changes: Record<string, unknown> = {},
    on: TestApi = app,
  ): Promise<ApplicationView> => {
    const created = await draft(name, amountCentavos, tenorMonths, changes);
    return submitApplication(on, tokens.paolo, created.id);
  };
  const maria = (changes: Record<string, unknown> = {}, on: TestApi = app) =>
    decided('Maria Santos', 15_000_000, 24, changes, on);
  const joel = () => decided('Joel Reyes', 20_000_000, 36);
  const ramon = () => decided('Ramon Cruz', 5_000_000, 12);

  const codes = (application: ApplicationView): string[] =>
    (application.decision?.reasons ?? []).map((each) => each.code);
  const rules = (decision: DecisionView | null) =>
    Object.fromEntries(
      (decision?.rules ?? []).map((rule) => [rule.id, rule.result]),
    );
  const count = async (table: 'decision_records' | 'case_history') =>
    Number(
      (
        await database.query<{ count: string }[]>(
          `SELECT count(*) AS count FROM ${table}`,
        )
      )[0].count,
    );
  const expectProblem = (
    response: request.Response,
    status: number,
    type: string,
  ) => {
    expect(response.status).toBe(status);
    expect(response.headers['content-type']).toMatch(
      /application\/problem\+json/,
    );
    expect((response.body as ProblemDetails).type).toBe(type);
  };

  // ------------------------------------ decided when it is submitted

  describe('an application is decided when it is submitted', () => {
    it('approves Maria Santos automatically: 742, grade A', async () => {
      const application = await maria();

      expect(application.status).toBe('AUTO_APPROVED');
      expect(application.decision).toMatchObject({
        sequence: 1,
        policyVersion: 'v1',
        outcome: 'APPROVE',
        complete: true,
        simulated: true,
        score: 742,
        grade: 'A',
        reasons: [],
        recommendedTerms: { amountCentavos: 15_000_000, tenorMonths: 24 },
        pricing: { grade: 'A', monthlyRateBp: 120 },
        decidedAt: now.toISOString(),
      });
      expect(application.decisionCount).toBe(1);
      expect(application.canRunDecision).toBe(false);
    });

    it('refers Joel Reyes: 612, grade C, a thin file, and recommends ₱100,000.00', async () => {
      const application = await joel();

      expect(application.status).toBe('REFERRED');
      expect(application.decision).toMatchObject({
        outcome: 'REFER',
        score: 612,
        grade: 'C',
        recommendedTerms: { amountCentavos: 10_000_000, tenorMonths: 36 },
        pricing: { grade: 'C', monthlyRateBp: 160 },
      });
      expect(codes(application)).toEqual(['R-THIN-FILE', 'R-SCORE-BAND']);
      // Complete, so there is nothing to run again.
      expect(application.canRunDecision).toBe(false);
    });

    it('declines Ramon Cruz on a sanctions match, without a score', async () => {
      const application = await ramon();

      expect(application.status).toBe('DECLINED');
      expect(application.decision).toMatchObject({
        outcome: 'DECLINE',
        score: null,
        grade: null,
        scoreParts: [],
        recommendedTerms: null,
        pricing: null,
      });
      expect(codes(application)).toEqual(['K-SANCTIONS']);
    });

    it('refers Nico Villareal for his debt: 615, grade C', async () => {
      const application = await decided('Nico Villareal', 25_000_000, 24);

      expect(application.status).toBe('REFERRED');
      expect(application.decision).toMatchObject({
        score: 615,
        grade: 'C',
        recommendedTerms: { amountCentavos: 25_000_000, tenorMonths: 24 },
      });
      expect(codes(application)).toEqual(['R-DTI', 'R-SCORE-BAND']);
    });

    it('refers Rafael Gomez for the amount alone: 707, grade B, and recommends the limit', async () => {
      const application = await decided('Rafael Gomez', 50_000_000, 36);

      expect(application.status).toBe('REFERRED');
      expect(application.decision).toMatchObject({
        score: 707,
        grade: 'B',
        recommendedTerms: { amountCentavos: 30_000_000, tenorMonths: 36 },
        pricing: { grade: 'B', monthlyRateBp: 140 },
      });
      expect(codes(application)).toEqual(['R-AMOUNT']);
    });

    it('shows how Maria Santos’s score is made up', async () => {
      const application = await maria();

      expect(
        application.decision?.scoreParts.map((part) => [
          part.part,
          part.points,
        ]),
      ).toEqual([
        ['BASE', 350],
        ['BUREAU_FILE', 235],
        ['DEBT_TO_INCOME', 87],
        ['YEARS_WITH_EMPLOYER', 70],
        ['MISSED_PAYMENT', 0],
      ]);
    });

    it('gives every seeded decline and referral a reason code with its sentence', async () => {
      const outcomes = [
        await joel(),
        await ramon(),
        await decided('Nico Villareal', 25_000_000, 24),
        await decided('Rafael Gomez', 50_000_000, 36),
      ];

      for (const application of outcomes) {
        expect(application.decision?.reasons.length).toBeGreaterThan(0);
        for (const each of application.decision?.reasons ?? []) {
          expect(each.code).toMatch(/^[KDR]-[A-Z-]+$/);
          expect(each.text.length).toBeGreaterThan(10);
        }
      }
    });
  });

  // ----------------------------------------------- the rules, over HTTP

  describe('the rules through the API', () => {
    it('counts age on the Philippine date: just after midnight there, a 21st birthday has come', async () => {
      // Maria Santos, for this test only, born on 1 December 2005.
      await database.query(
        `UPDATE applicants SET date_of_birth = '2005-12-01' WHERE reference = 'APL-0001'`,
      );
      try {
        // 23:30 on 30 November in the Philippines: still 20.
        clock.set(new Date('2026-11-30T15:30:00.000Z'));
        const before = await maria();
        // 00:30 on 1 December in the Philippines. In UTC it is still 30 November.
        clock.set(new Date('2026-11-30T16:30:00.000Z'));
        const after = await maria();

        expect(before.decision?.inputs.decisionDate).toBe('2026-11-30');
        expect(before.status).toBe('DECLINED');
        expect(codes(before)).toEqual(['K-AGE']);

        expect(after.decision?.inputs.decisionDate).toBe('2026-12-01');
        expect(after.decision?.inputs.applicant.dateOfBirth).toBe('2005-12-01');
        expect(
          after.decision?.rules.find((rule) => rule.id === 'AGE'),
        ).toMatchObject({ result: 'PASSED', value: '21 years' });
        expect(after.status).toBe('AUTO_APPROVED');
      } finally {
        await database.query(
          `UPDATE applicants SET date_of_birth = '1995-03-14' WHERE reference = 'APL-0001'`,
        );
      }
    });

    it('declines debt one centavo above half of income, and not debt at exactly half', async () => {
      const above = await maria({ monthlyObligationsCentavos: 3_900_001 });
      const exactly = await maria({ monthlyObligationsCentavos: 3_900_000 });

      expect(above.status).toBe('DECLINED');
      expect(codes(above)).toEqual(['K-DTI']);
      expect(above.decision?.score).toBeNull();
      expect(exactly.status).not.toBe('DECLINED');
      expect(rules(exactly.decision).DEBT_CAP).toBe('PASSED');
    });

    it('approves at the automatic approval limit and refers one centavo above it', async () => {
      const atLimit = await decided('Maria Santos', 30_000_000, 24);
      const above = await decided('Maria Santos', 30_000_001, 24);

      expect(atLimit.status).toBe('AUTO_APPROVED');
      expect(above.status).toBe('REFERRED');
      expect(codes(above)).toEqual(['R-AMOUNT']);
      expect(above.decision?.recommendedTerms?.amountCentavos).toBe(30_000_000);
    });
  });

  // ------------------------------------------------------ the decision record

  describe('the decision record', () => {
    it('holds the inputs as they were, the policy version and every rule’s result', async () => {
      const application = await joel();
      const record = application.decision!;

      expect(record.policyVersion).toBe('v1');
      expect(record.simulated).toBe(true);
      expect(record.inputs).toEqual({
        decisionDate: '2026-12-01',
        application: {
          requestedAmountCentavos: 20_000_000,
          requestedTenorMonths: 36,
          declaredMonthlyIncomeCentavos: 5_600_000,
          monthlyObligationsCentavos: 600_000,
        },
        applicant: {
          reference: 'APL-0002',
          dateOfBirth: '1999-08-22',
          employedSince: '2023-09-01',
        },
        product: {
          code: 'PL',
          autoApprovalLimitCentavos: 30_000_000,
          monthlyRateBpByGrade: { A: 120, B: 140, C: 160 },
        },
        screening: {
          status: 'ANSWERED',
          answer: {
            provider: { provider: 'simulated-screening', mode: 'simulated' },
            identityVerified: true,
            sanctionsMatch: false,
          },
        },
        bureau: {
          status: 'ANSWERED',
          answer: {
            provider: {
              provider: 'simulated-credit-bureau',
              mode: 'simulated',
            },
            fileDepth: 'THIN',
            bureauScore: null,
            tradeLines: 1,
            missedPaymentLast12Months: false,
            existingDefault: false,
          },
        },
      });
      expect(rules(record)).toEqual({
        AGE: 'PASSED',
        SANCTIONS: 'PASSED',
        EXISTING_DEFAULT: 'PASSED',
        DEBT_CAP: 'PASSED',
        IDENTITY: 'NOT_TRIGGERED',
        THIN_FILE: 'TRIGGERED',
        DEBT_REFERRAL: 'NOT_TRIGGERED',
        AMOUNT_LIMIT: 'NOT_TRIGGERED',
      });
    });

    it('is not altered by a later change to the product', async () => {
      const application = await maria();
      await database.query(
        `UPDATE products SET auto_approval_limit_centavos = 10000000 WHERE code = 'PL'`,
      );

      try {
        const response = await listDecisions(application.id).expect(200);

        expect(
          (response.body as DecisionView[])[0].inputs.product
            .autoApprovalLimitCentavos,
        ).toBe(30_000_000);
      } finally {
        await database.query(
          `UPDATE products SET auto_approval_limit_centavos = 30000000 WHERE code = 'PL'`,
        );
      }
    });

    it.each([
      [
        'a change to its outcome',
        `UPDATE decision_records SET outcome = 'APPROVE'`,
      ],
      ['its removal', 'DELETE FROM decision_records'],
      [
        'the removal of every record at once',
        'TRUNCATE decision_records CASCADE',
      ],
      [
        'the removal of every record with its application',
        // Every table that refers to an application is named, or PostgreSQL
        // refuses the statement before any guard is asked. The table under
        // test comes first, so its own guard is the one that answers.
        'TRUNCATE decision_records, recommendations, case_history, disbursements, repayment_instalments, loan_accounts, bookings, offers, applications, statement_requests',
      ],
    ])(
      'refuses %s, made directly on the stored data',
      async (_label, statement) => {
        const application = await ramon();
        const stored = () =>
          database.query<unknown[]>(
            'SELECT id, outcome, result FROM decision_records WHERE application_id = $1',
            [application.id],
          );
        const before = await stored();

        await expect(database.query(statement)).rejects.toThrow(/append-only/);

        expect(await stored()).toEqual(before);
      },
    );

    it('cannot be an approval made without a service or without a score: the database refuses the row', async () => {
      const application = await ramon();
      const insert = (complete: boolean, score: number | null) =>
        database.query(
          `INSERT INTO decision_records (application_id, sequence, policy_version, outcome, score, grade, complete, simulated, inputs, result, decided_at)
           VALUES ($1, 2, 'v1', 'APPROVE', $2, $3, $4, true, '{}', '{}', now())`,
          [application.id, score, score === null ? null : 'A', complete],
        );

      await expect(insert(false, 742)).rejects.toThrow(
        'decision_records_approval_is_complete_and_scored',
      );
      await expect(insert(true, null)).rejects.toThrow(
        'decision_records_approval_is_complete_and_scored',
      );
    });

    it('cannot share its number with another record of the same application', async () => {
      const application = await ramon();

      await expect(
        database.query(
          `INSERT INTO decision_records (application_id, sequence, policy_version, outcome, complete, simulated, inputs, result, decided_at)
           VALUES ($1, 1, 'v1', 'DECLINE', true, true, '{}', '{}', now())`,
          [application.id],
        ),
      ).rejects.toThrow('decision_records_one_per_number');
    });
  });

  // ------------------------------------------------------- reading it again

  describe('a decided application read again', () => {
    it('is the same on every read, and after signing in again: the status, the decision and the history that submitting returned', async () => {
      for (const submitted of [await maria(), await joel(), await ramon()]) {
        const first = await readApplication(app, tokens.paolo, submitted.id);
        const second = await readApplication(app, tokens.paolo, submitted.id);
        // A new session, as after closing the console and coming back.
        const again = await signIn(app, STAFF.paolo);
        const third = await readApplication(app, again.token, submitted.id);

        expect(first).toEqual(submitted);
        expect(second).toEqual(submitted);
        expect(third).toEqual(submitted);
        expect(submitted.decision).not.toBeNull();
      }
    });
  });

  // ------------------------------------------------------------- replaying

  describe('replaying a decision', () => {
    it('matches for an approval, a referral and a decline, and adds nothing', async () => {
      const records = [
        (await maria()).decision!,
        (await joel()).decision!,
        (await ramon()).decision!,
      ];
      const before = [
        await count('decision_records'),
        await count('case_history'),
      ];

      for (const record of records) {
        const response = await replay(record.id).expect(200);
        const result = response.body as ReplayView;

        expect(result.matches).toBe(true);
        expect(result.policyVersion).toBe('v1');
        expect(result.replayed.outcome).toBe(record.outcome);
        expect(result.replayed.score).toBe(record.score);
      }
      expect([
        await count('decision_records'),
        await count('case_history'),
      ]).toEqual(before);
    });

    it('uses the stored inputs, not what is on file or in the product today', async () => {
      const record = (await maria()).decision!;
      await database.query(
        `UPDATE applicants SET monthly_income_centavos = 100 WHERE reference = 'APL-0001'`,
      );
      await database.query(
        `UPDATE products SET auto_approval_limit_centavos = 1 WHERE code = 'PL'`,
      );

      try {
        const response = await replay(record.id).expect(200);

        expect(response.body).toMatchObject({
          matches: true,
          replayed: { outcome: 'APPROVE', score: 742 },
        });
      } finally {
        await database.query(
          `UPDATE applicants SET monthly_income_centavos = 7800000 WHERE reference = 'APL-0001'`,
        );
        await database.query(
          `UPDATE products SET auto_approval_limit_centavos = 30000000 WHERE code = 'PL'`,
        );
      }
    });

    it('uses the record’s own policy version, not the one now current', async () => {
      const underV1 = (await maria()).decision!;

      // A later release: v2 is current, and it refers what v1 approved.
      const later = await startApi({
        clock,
        overrides: [
          { provide: PolicyRegistry, useClass: RegistryWithV2Current },
        ],
      });
      try {
        const underV2 = await maria({}, later);
        expect(underV2.status).toBe('REFERRED');
        expect(underV2.decision?.policyVersion).toBe('v2');

        const response = await replay(underV1.id, 'paolo', later).expect(200);

        expect(response.body).toMatchObject({
          policyVersion: 'v1',
          matches: true,
          replayed: { policyVersion: 'v1', outcome: 'APPROVE', score: 742 },
        });
      } finally {
        await later.close();
      }
    });

    it('matches for a record made without a service, too', async () => {
      await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'OUTAGE');
      const record = (await maria()).decision!;

      const response = await replay(record.id).expect(200);

      expect(response.body).toMatchObject({
        matches: true,
        replayed: {
          outcome: 'REFER',
          score: null,
          reasons: [{ code: 'R-BUREAU-UNAVAILABLE' }],
        },
      });
    });

    it('says so when a stored result is not what its stored inputs give', async () => {
      const record = (await maria()).decision!;
      // A record cannot be changed: the database refuses it. To have one
      // that no longer follows from its inputs, its guard is switched off
      // for one statement, which only the table's owner can do.
      await database.transaction(async (manager) => {
        await manager.query(
          'ALTER TABLE decision_records DISABLE TRIGGER decision_records_is_append_only',
        );
        await manager.query(
          `UPDATE decision_records
           SET result = jsonb_set(result, '{score}', '743') WHERE id = $1`,
          [record.id],
        );
        await manager.query(
          'ALTER TABLE decision_records ENABLE TRIGGER decision_records_is_append_only',
        );
      });

      const response = await replay(record.id).expect(200);

      // The replay shows both, and does not take the stored one's word.
      expect(response.body).toMatchObject({
        matches: false,
        stored: { outcome: 'APPROVE', score: 743 },
        replayed: { outcome: 'APPROVE', score: 742 },
      });
    });

    it('refuses a record that does not exist, and an id that is not one', async () => {
      expectProblem(
        await replay('00000000-0000-4000-8000-000000000000'),
        404,
        '/problems/not-found',
      );
      expectProblem(
        await replay('not-an-id'),
        400,
        '/problems/validation-failed',
      );
    });
  });

  // ------------------------------------- a service that does not answer

  describe('a service that does not answer', () => {
    it('refers on a bureau outage: no score, one reason, and the record says what was missing', async () => {
      await setNextCall(app, tokens.ella, 'CREDIT_BUREAU', 'OUTAGE');

      const application = await maria();

      expect(application.status).toBe('REFERRED');
      expect(codes(application)).toEqual(['R-BUREAU-UNAVAILABLE']);
      expect(application.decision).toMatchObject({
        complete: false,
        score: null,
        grade: null,
        recommendedTerms: null,
        pricing: null,
        inputs: { bureau: { status: 'UNAVAILABLE', reason: 'OUTAGE' } },
      });
      expect(rules(application.decision).EXISTING_DEFAULT).toBe(
        'NOT_EVALUATED',
      );
      expect(application.canRunDecision).toBe(true);
    });

    it('refers the same way when the bureau times out', async () => {
      await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'TIMEOUT');

      const application = await withShortWait(app, () => maria());

      // The simulator never answers in this mode. Being decided at all
      // shows that the waiting time ended the wait.
      expect(application.status).toBe('REFERRED');
      expect(codes(application)).toEqual(['R-BUREAU-UNAVAILABLE']);
      expect(application.decision?.inputs.bureau).toEqual({
        status: 'UNAVAILABLE',
        reason: 'TIMEOUT',
      });
    });

    it('refers the same way when the screening service times out', async () => {
      await setNextCall(app, tokens.paolo, 'SCREENING', 'TIMEOUT');

      const application = await withShortWait(app, () => maria());

      expect(application.status).toBe('REFERRED');
      expect(codes(application)).toEqual(['R-SCREENING-UNAVAILABLE']);
      expect(application.decision?.inputs.screening).toEqual({
        status: 'UNAVAILABLE',
        reason: 'TIMEOUT',
      });
      // The bureau answered, and was not kept waiting by the other service.
      expect(application.decision?.inputs.bureau.status).toBe('ANSWERED');
    });

    it('refers even a strong applicant on a screening outage', async () => {
      await setNextCall(app, tokens.paolo, 'SCREENING', 'OUTAGE');

      const application = await maria();

      expect(application.status).toBe('REFERRED');
      expect(codes(application)).toEqual(['R-SCREENING-UNAVAILABLE']);
      expect(application.decision?.score).toBeNull();
      expect(rules(application.decision).SANCTIONS).toBe('NOT_EVALUATED');
    });

    it('still declines on a knockout it can evaluate', async () => {
      await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'OUTAGE');

      const application = await ramon();

      expect(application.status).toBe('DECLINED');
      expect(codes(application)).toEqual(['K-SANCTIONS']);
      expect(application.decision?.complete).toBe(false);
      expect(application.canRunDecision).toBe(false);
    });

    it('names both services, the bureau first, when both are down', async () => {
      await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'OUTAGE');
      await setNextCall(app, tokens.paolo, 'SCREENING', 'OUTAGE');

      const application = await maria();

      expect(application.status).toBe('REFERRED');
      expect(codes(application)).toEqual([
        'R-BUREAU-UNAVAILABLE',
        'R-SCREENING-UNAVAILABLE',
      ]);
      expect(application.decision?.score).toBeNull();
    });

    it('claims nothing else during an outage: a large amount is not mentioned', async () => {
      await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'OUTAGE');

      const application = await decided('Rafael Gomez', 50_000_000, 36);

      expect(codes(application)).toEqual(['R-BUREAU-UNAVAILABLE']);
      expect(rules(application.decision)).toMatchObject({
        THIN_FILE: 'NOT_EVALUATED',
        DEBT_REFERRAL: 'NOT_EVALUATED',
        AMOUNT_LIMIT: 'NOT_EVALUATED',
      });
    });

    it('treats an error the bureau should never raise as no answer, and does not fail', async () => {
      const faulty = await startApi({
        clock,
        overrides: [
          {
            provide: CREDIT_BUREAU_PORT,
            useValue: {
              getReport: () => {
                throw new TypeError('Cannot read properties of undefined');
              },
            },
          },
        ],
      });
      try {
        const application = await maria({}, faulty);

        expect(application.status).toBe('REFERRED');
        expect(codes(application)).toEqual(['R-BUREAU-UNAVAILABLE']);
        expect(application.decision?.inputs.bureau).toEqual({
          status: 'UNAVAILABLE',
          reason: 'ERROR',
        });
      } finally {
        await faulty.close();
      }
    });
  });

  // ------------------------------------------- running a decision again

  describe('running a decision again', () => {
    const referredWithoutBureau = async (): Promise<ApplicationView> => {
      await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'OUTAGE');
      return maria();
    };

    it('decides again once the bureau is back, and keeps the first record', async () => {
      const referred = await referredWithoutBureau();
      const first = referred.decision!;
      clock.set(new Date('2026-12-01T03:00:00.000Z'));

      const response = await runDecision(referred.id).expect(200);
      const application = response.body as ApplicationView;

      expect(application.status).toBe('AUTO_APPROVED');
      expect(application.decision).toMatchObject({
        sequence: 2,
        score: 742,
        complete: true,
      });
      expect(application.decisionCount).toBe(2);
      const all = (await listDecisions(referred.id).expect(200))
        .body as DecisionView[];
      expect(all.map((record) => record.sequence)).toEqual([1, 2]);
      expect(all[0]).toEqual(first);
      // Complete now: it cannot be run again.
      expectProblem(
        await runDecision(referred.id),
        409,
        '/problems/wrong-state',
      );
    });

    it('records who asked, between the two decisions the system made', async () => {
      const referred = await referredWithoutBureau();

      await runDecision(referred.id).expect(200);

      const history = (await readApplication(app, tokens.paolo, referred.id))
        .history;
      expect(
        history
          .slice(2)
          .map((entry) => [
            entry.action,
            entry.actor.name,
            entry.actor.role,
            entry.fromStatus,
            entry.toStatus,
            entry.simulated,
          ]),
      ).toEqual([
        ['DECISION_MADE', 'System', null, 'SUBMITTED', 'REFERRED', true],
        [
          'DECISION_RERUN_REQUESTED',
          'Paolo Tan',
          'LOAN_OFFICER',
          'REFERRED',
          'REFERRED',
          false,
        ],
        ['DECISION_MADE', 'System', null, 'REFERRED', 'AUTO_APPROVED', true],
      ]);
      expect(history.at(-2)?.summary).toBe(
        'Asked for the decision to be run again.',
      );
    });

    it('adds another incomplete record while the bureau is still down, and may be run again', async () => {
      const referred = await referredWithoutBureau();
      await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'OUTAGE');

      const response = await runDecision(referred.id).expect(200);
      const application = response.body as ApplicationView;

      expect(application.status).toBe('REFERRED');
      const all = (await listDecisions(referred.id).expect(200))
        .body as DecisionView[];
      expect(all.map((record) => [record.sequence, record.complete])).toEqual([
        [1, false],
        [2, false],
      ]);
      expect(application.canRunDecision).toBe(true);
    });

    it.each(['the decision record', 'the history entry of the decision'])(
      'leaves an application submitted when %s cannot be stored, and decides it when run',
      async (whatFails) => {
        const created = await draft('Maria Santos', 15_000_000, 24);
        let response: request.Response;

        if (whatFails === 'the decision record') {
          // A fault in the database itself: no decision record can be inserted.
          await database.query(`
            CREATE FUNCTION test_refuse_decision_record() RETURNS trigger
            LANGUAGE plpgsql AS $$
            BEGIN
              RAISE EXCEPTION 'test fault: decision records cannot be stored';
            END;
            $$`);
          await database.query(`
            CREATE TRIGGER test_refuse_decision_record
            BEFORE INSERT ON decision_records
            FOR EACH ROW EXECUTE FUNCTION test_refuse_decision_record()`);
          try {
            response = await http()
              .post(`/api/applications/${created.id}/submit`)
              .set(bearer(tokens.paolo));
          } finally {
            await database.query(
              'DROP TRIGGER test_refuse_decision_record ON decision_records',
            );
            await database.query('DROP FUNCTION test_refuse_decision_record');
          }
        } else {
          // A fault after the record is inserted: its history entry fails.
          const broken = await startApi({
            clock,
            overrides: [
              {
                provide: CaseHistoryService,
                useClass: HistoryThatCannotRecordDecisions,
              },
            ],
          });
          try {
            response = await http(broken)
              .post(`/api/applications/${created.id}/submit`)
              .set(bearer(tokens.paolo));
          } finally {
            await broken.close();
          }
        }

        // A server failure, not a refusal.
        expect(response.status).toBe(500);
        expect((response.body as ProblemDetails).type).toBe('about:blank');

        // The submission stands. The record, the status and the history
        // entry of the decision are saved together, which here means not at
        // all.
        const submitted = await readApplication(app, tokens.paolo, created.id);
        expect(submitted).toMatchObject({
          status: 'SUBMITTED',
          submittedBy: { fullName: 'Paolo Tan' },
          submittedAt: now.toISOString(),
          decision: null,
          decisionCount: 0,
          canRunDecision: true,
        });
        expect(submitted.history.map((entry) => entry.action)).toEqual([
          'APPLICATION_CREATED',
          'APPLICATION_SUBMITTED',
        ]);
        expect(await count('decision_records')).toBe(0);

        const decidedNow = (await runDecision(created.id).expect(200))
          .body as ApplicationView;

        expect(decidedNow.status).toBe('AUTO_APPROVED');
        expect(decidedNow.decision).toMatchObject({ sequence: 1, score: 742 });
        expect(decidedNow.decisionCount).toBe(1);
        // The request is recorded as Paolo Tan's. It is the first decision,
        // so it is not called a run "again".
        expect(
          decidedNow.history
            .slice(2)
            .map((entry) => [entry.action, entry.actor.name, entry.summary]),
        ).toEqual([
          [
            'DECISION_RERUN_REQUESTED',
            'Paolo Tan',
            'Asked for the decision to be run.',
          ],
          [
            'DECISION_MADE',
            'System',
            'Policy v1 approved the application automatically. Score 742, grade A.',
          ],
        ]);
      },
    );

    it('answers a submission with the decided application when another request runs the decision in between', async () => {
      const created = await draft('Maria Santos', 15_000_000, 24);
      // A bureau that, the first time it is asked (by the submission), lets
      // a second request run the decision to its end before it answers. The
      // submission then finds the application decided already.
      let asked = 0;
      let inBetween: request.Response | undefined;
      const holder: { api?: TestApi } = {};
      holder.api = await startApi({
        clock,
        overrides: [
          {
            provide: CREDIT_BUREAU_PORT,
            useValue: {
              getReport: async () => {
                asked += 1;
                if (asked === 1) {
                  inBetween = await runDecision(
                    created.id,
                    'paolo',
                    holder.api,
                  );
                }
                return {
                  provider: { provider: 'test-bureau', mode: 'simulated' },
                  ...SIMULATED_BUREAU_FILES['APL-0001'],
                };
              },
            },
          },
        ],
      });
      try {
        const response = await http(holder.api)
          .post(`/api/applications/${created.id}/submit`)
          .set(bearer(tokens.paolo));

        // Submitted and decided is what was asked for, whichever request
        // stored the decision: this is not a refusal.
        expect(response.status).toBe(200);
        const submitted = response.body as ApplicationView;
        expect(submitted.submittedBy?.fullName).toBe('Paolo Tan');
        expect(submitted.status).not.toBe('SUBMITTED');
        expect(submitted.decisionCount).toBe(1);
        expect(
          submitted.history.filter((entry) => entry.action === 'DECISION_MADE'),
        ).toHaveLength(1);
        expect(inBetween).toBeDefined();
      } finally {
        await holder.api.close();
      }
    });

    it('is refused for an approved, a completely referred and a declined application, and for a draft', async () => {
      const refused = [
        await maria(),
        await joel(),
        await ramon(),
        await draft('Maria Santos', 15_000_000, 24),
      ];
      const before = [
        await count('decision_records'),
        await count('case_history'),
      ];

      for (const application of refused) {
        expectProblem(
          await runDecision(application.id),
          409,
          '/problems/wrong-state',
        );
      }

      // No record was added, and a refused request leaves no history entry.
      expect([
        await count('decision_records'),
        await count('case_history'),
      ]).toEqual(before);
    });

    it('answers 404 for an application that does not exist, and 400 for an id that is not one', async () => {
      const missing = '00000000-0000-4000-8000-000000000000';

      expectProblem(await runDecision(missing), 404, '/problems/not-found');
      expectProblem(await listDecisions(missing), 404, '/problems/not-found');
      expectProblem(
        await runDecision('not-an-id'),
        400,
        '/problems/validation-failed',
      );
      expectProblem(
        await listDecisions('not-an-id'),
        400,
        '/problems/validation-failed',
      );
    });

    it('adds exactly one record when several requests to run it arrive together', async () => {
      // A bureau that is down every time, and counts how often it is asked.
      // Each of these requests, taken alone, would be allowed to add another
      // incomplete record; only the check of the record number, under the
      // row lock, stops the rest.
      let asked = 0;
      const down = await startApi({
        clock,
        overrides: [
          {
            provide: CREDIT_BUREAU_PORT,
            useValue: {
              getReport: () => {
                asked += 1;
                return Promise.reject(
                  new ProviderUnavailableError('test-bureau', 'OUTAGE'),
                );
              },
            },
          },
        ],
      });
      try {
        const referred = await maria({}, down);
        expect(referred.canRunDecision).toBe(true);

        for (let round = 1; round <= 4; round++) {
          // "Together" is made certain, not hoped for. This test holds the
          // application's row lock, so no request can store a decision yet.
          // Once the bureau has been asked four times, all four requests
          // have taken their first look and seen the same number of
          // records. Only then is the lock let go. Without this, requests
          // that happen to run one after another would each be a new,
          // allowed run, which is a different scenario.
          asked = 0;
          const holder = database.createQueryRunner();
          await holder.connect();
          await holder.startTransaction();
          let responses: request.Response[];
          try {
            await holder.query(
              'SELECT id FROM applications WHERE id = $1 FOR UPDATE',
              [referred.id],
            );
            const sent = Promise.all([
              runDecision(referred.id, 'paolo', down),
              runDecision(referred.id, 'paolo', down),
              runDecision(referred.id, 'paolo', down),
              runDecision(referred.id, 'paolo', down),
            ]);
            for (let waited = 0; asked < 4; waited += 5) {
              if (waited > 20_000) {
                throw new Error(
                  `Only ${asked} of 4 requests asked the bureau.`,
                );
              }
              await new Promise((resolve) => setTimeout(resolve, 5));
            }
            await holder.commitTransaction();
            responses = await sent;
          } finally {
            if (holder.isTransactionActive) await holder.rollbackTransaction();
            await holder.release();
          }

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
          const all = (await listDecisions(referred.id).expect(200))
            .body as DecisionView[];
          expect(all).toHaveLength(1 + round);
          expect(all.map((record) => record.sequence)).toEqual(
            all.map((_, index) => index + 1),
          );
        }
      } finally {
        await down.close();
      }
    });
  });

  // ------------------------------------------------- history of decisions

  describe('decisions in the case history', () => {
    const decisionEntry = async (application: ApplicationView) =>
      (await readApplication(app, tokens.paolo, application.id)).history.at(
        -1,
      )!;

    it('records an approval as the system’s, marked simulated', async () => {
      const application = await maria();

      const history = (await readApplication(app, tokens.paolo, application.id))
        .history;
      expect(history.map((entry) => entry.action)).toEqual([
        'APPLICATION_CREATED',
        'APPLICATION_SUBMITTED',
        'DECISION_MADE',
      ]);
      expect(history[1].actor.name).toBe('Paolo Tan');
      expect(history[2]).toMatchObject({
        action: 'DECISION_MADE',
        actor: { id: null, name: 'System', role: null },
        fromStatus: 'SUBMITTED',
        toStatus: 'AUTO_APPROVED',
        simulated: true,
        summary:
          'Policy v1 approved the application automatically. Score 742, grade A.',
        occurredAt: now.toISOString(),
      });
      // What a person did is not marked simulated.
      expect(history[0].simulated).toBe(false);
      expect(history[1].simulated).toBe(false);
    });

    it('records a referral with its reasons in words', async () => {
      expect((await decisionEntry(await joel())).summary).toBe(
        'Policy v1 referred the application for review. Score 612, grade C. Thin credit bureau file. The score is in the referral band, 600 to 699.',
      );
    });

    it('records a decline with its reasons in words', async () => {
      expect((await decisionEntry(await ramon())).summary).toBe(
        'Policy v1 declined the application. No score was calculated. Sanctions or watchlist match.',
      );
    });

    it('carries the simulated label through the record and both stored answers', async () => {
      const application = await maria();

      expect(application.decision?.simulated).toBe(true);
      expect(application.decision?.inputs.bureau).toMatchObject({
        answer: {
          provider: { provider: 'simulated-credit-bureau', mode: 'simulated' },
        },
      });
      expect(application.decision?.inputs.screening).toMatchObject({
        answer: {
          provider: { provider: 'simulated-screening', mode: 'simulated' },
        },
      });
      expect((await decisionEntry(application)).simulated).toBe(true);
    });
  });

  // ------------------------------------------------------- loan officers only

  describe('only loan officers see and run decisions', () => {
    it.each<StaffName>(['rina', 'ben', 'marco', 'ella'])(
      'refuses %s reading the records, replaying one and running the decision again',
      async (name) => {
        await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'OUTAGE');
        const application = await maria();
        const before = [
          await count('decision_records'),
          await count('case_history'),
        ];

        for (const response of [
          await listDecisions(application.id, name),
          await replay(application.decision!.id, name),
          await runDecision(application.id, name),
        ]) {
          expectProblem(response, 403, '/problems/not-permitted');
          expect(JSON.stringify(response.body)).not.toContain(
            'R-BUREAU-UNAVAILABLE',
          );
        }

        expect([
          await count('decision_records'),
          await count('case_history'),
        ]).toEqual(before);
      },
    );

    it('asks a caller with no session to sign in, on each of the three routes', async () => {
      const application = await maria();

      for (const response of [
        await http().get(`/api/applications/${application.id}/decisions`),
        await http().post(`/api/decisions/${application.decision!.id}/replay`),
        await http().post(`/api/applications/${application.id}/decision`),
      ]) {
        expectProblem(response, 401, '/problems/not-signed-in');
      }
    });
  });
});
