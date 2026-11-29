import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  ApplicantView,
  ApplicationView,
} from '../src/applications/application.types';
import type { BorrowerApplicationView } from '../src/channel/borrower-view';
import type { ProblemDetails } from '../src/common/problem-details';
import {
  bearer,
  clearLendingData,
  createApplication,
  readApplication,
  seededApplicants,
  sendTogether,
  setNextCall,
  signInEveryone,
  type StaffName,
  startApi,
  submitApplication,
  type TestApi,
  TestClock,
  withShortWait,
} from './support/api';
import {
  asChannel,
  joelFromApp,
  listForCustomer,
  mariaFromApp,
  sendFromApp,
  startEditionTwo,
  stopEditionTwo,
} from './support/edition-two';
import {
  type OutsideService,
  type OutsideServices,
  startOutside,
  startOutsideServices,
} from './support/outside-services';

/**
 * Edition 2.0: a loan officer asks a referred applicant for bank
 * statements, the borrower's app hands them over, and the customer profile
 * service's analysis of them is recorded (the PRD's F2, steps 03 to 05).
 * HTTP, real PostgreSQL, and the customer profile service, the fraud check
 * and the e-signature service each running as a process of its own.
 *
 * Spec: openspec/specs/statement-request.
 */
describe('Edition 2.0: bank statements for a referred application (HTTP, real PostgreSQL, real outside services)', () => {
  const now = new Date('2026-12-01T02:00:00.000Z');
  let outside: OutsideServices;
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  let applicants: Record<string, ApplicantView>;
  let keys = 0;

  const http = (target: TestApi = app) => request(target.getHttpServer());
  const problem = (response: request.Response) =>
    response.body as ProblemDetails;
  const open = (id: string, who: StaffName = 'paolo', target: TestApi = app) =>
    readApplication(target, tokens[who], id);
  const act = (
    id: string,
    route: string,
    who: StaffName = 'paolo',
    target: TestApi = app,
  ) =>
    http(target)
      .post(`/api/applications/${id}/${route}`)
      .set(bearer(tokens[who]));
  const ask = (id: string, who: StaffName = 'paolo') =>
    act(id, 'statement-request', who);
  const runAgain = (id: string, who: StaffName = 'paolo') =>
    act(id, 'statement-analysis', who);
  const report = (
    id: string,
    customerReference = 'CUS-0002',
    target: TestApi = app,
  ) =>
    http(target)
      .post(`/api/channel/applications/${id}/statements`)
      .set(asChannel)
      .send({ customerReference });
  const actions = (application: ApplicationView) =>
    application.history.map((entry) => entry.action);
  const last = (application: ApplicationView) => application.history.at(-1)!;
  const requests = async (id: string) =>
    database.query<Record<string, unknown>[]>(
      'SELECT * FROM statement_requests WHERE application_id = $1',
      [id],
    );

  /** An application from the app. */
  const fromApp = async (
    body: Record<string, unknown>,
    target: TestApi = app,
  ): Promise<BorrowerApplicationView> => {
    keys += 1;
    return (
      await sendFromApp(target, `key-statements-${keys}`, body).expect(201)
    ).body as BorrowerApplicationView;
  };
  /** Joel Reyes's application: ₱200,000.00 over 36 months, referred for a thin file. */
  const joelReferred = (target: TestApi = app) =>
    fromApp(joelFromApp(), target);
  /** ...and asked for his statements by Paolo Tan. */
  const joelAsked = async (): Promise<BorrowerApplicationView> => {
    const referred = await joelReferred();
    await ask(referred.id).expect(201);
    return referred;
  };
  /** ...and his statements received and analysed. */
  const joelAnalysed = async (): Promise<BorrowerApplicationView> => {
    const asked = await joelAsked();
    await report(asked.id).expect(200);
    return asked;
  };
  /** ...received while the customer profile service was down. */
  const joelNotAnalysed = async (): Promise<BorrowerApplicationView> => {
    const asked = await joelAsked();
    await outside.customerProfile.setNextCall('OUTAGE');
    await report(asked.id).expect(200);
    return asked;
  };
  const recommendation = {
    outcome: 'APPROVE',
    amountCentavos: 12_000_000,
    tenorMonths: 36,
    reasonCode: 'RV-INCOME-VERIFIED',
    rationale: 'Three months of statements bear out the income declared.',
  };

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

  // ------------------------------------------------------------- asking

  describe('a loan officer asks for bank statements', () => {
    /** Scenario: Paolo Tan asks Joel Reyes for statements. */
    it('makes the application wait for them, with the request and its history entry', async () => {
      const referred = await joelReferred();
      const before = await open(referred.id);
      expect(before.status).toBe('REFERRED');
      expect(before.statements).toBeNull();
      expect(before.statementActions).toEqual({
        canRequest: true,
        canRunAnalysis: false,
      });

      const response = await ask(referred.id).expect(201);
      const application = response.body as ApplicationView;

      expect(application.status).toBe('STATEMENTS_REQUESTED');
      expect(application.statements).toEqual({
        months: 3,
        requestedBy: {
          id: expect.any(String) as string,
          fullName: 'Paolo Tan',
        },
        requestedAt: now.toISOString(),
        receivedAt: null,
        analysis: null,
      });
      expect(last(application)).toMatchObject({
        action: 'STATEMENTS_REQUESTED',
        actor: { name: 'Paolo Tan', role: 'LOAN_OFFICER' },
        fromStatus: 'REFERRED',
        toStatus: 'STATEMENTS_REQUESTED',
        summary:
          'Asked Joel Reyes for the last 3 months of bank statements, through the WhiteBank app (simulated).',
        simulated: false,
      });
      expect(await requests(referred.id)).toHaveLength(1);
    });

    /** Scenario: Only a loan officer may ask. */
    it.each<StaffName>(['rina', 'marco', 'ella'])(
      'refuses %s with 403 and leaves the application as it was',
      async (who) => {
        const referred = await joelReferred();

        const refused = await ask(referred.id, who).expect(403);

        expect(problem(refused).type).toBe('/problems/not-permitted');
        expect((await open(referred.id)).status).toBe('REFERRED');
        expect(await requests(referred.id)).toEqual([]);
      },
    );

    it('refuses the borrower’s app with 403, and a request with no session with 401', async () => {
      const referred = await joelReferred();

      await http()
        .post(`/api/applications/${referred.id}/statement-request`)
        .set(asChannel)
        .expect(403);
      await http()
        .post(`/api/applications/${referred.id}/statement-request`)
        .expect(401);
      expect(await requests(referred.id)).toEqual([]);
    });

    /** Scenario: Only a referred application with a complete decision. */
    it('refuses a draft, an approved, a declined and a recommended application, and one referred without the credit bureau', async () => {
      const maria = applicants['Maria Santos'];
      const draft = await createApplication(app, tokens.paolo, {
        applicantId: maria.id,
        productCode: 'PL',
      });
      const approved = await fromApp(mariaFromApp());
      const declined = await fromApp(
        mariaFromApp({
          customerReference: 'CUS-0003',
          requestedAmountCentavos: 5_000_000,
          requestedTenorMonths: 12,
          declaredMonthlyIncomeCentavos: 6_000_000,
          monthlyObligationsCentavos: 0,
        }),
      );
      const recommended = await joelReferred();
      await act(recommended.id, 'recommendation')
        .send(recommendation)
        .expect(200);
      await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'OUTAGE');
      const incomplete = await joelReferred();

      const statuses: string[] = [];
      for (const one of [draft, approved, declined, recommended, incomplete]) {
        const refused = await ask(one.id).expect(409);
        expect(problem(refused).type).toBe('/problems/wrong-state');
        expect(await requests(one.id)).toEqual([]);
        const opened = await open(one.id);
        expect(opened.statementActions?.canRequest).toBe(false);
        statuses.push(opened.status);
      }
      expect(statuses).toEqual([
        'DRAFT',
        'AUTO_APPROVED',
        'DECLINED',
        'RECOMMENDED',
        'REFERRED',
      ]);
    });

    it('answers an application that does not exist as not found, and an id that is not one as not valid', async () => {
      await ask('6f1c2e0a-0000-4000-8000-000000000001').expect(404);
      await ask('not-an-id').expect(400);
    });

    it('refuses a request that carries anything', async () => {
      const referred = await joelReferred();

      await ask(referred.id).send({ months: 12 }).expect(400);

      expect(await requests(referred.id)).toEqual([]);
    });

    /** Scenario: An application a staff member captured. */
    it('asks on an application a staff member captured, and the app is told of it', async () => {
      const joel = applicants['Joel Reyes'];
      const draft = await createApplication(app, tokens.paolo, {
        applicantId: joel.id,
        productCode: 'PL',
        requestedAmountCentavos: 20_000_000,
        requestedTenorMonths: 36,
        declaredMonthlyIncomeCentavos: joel.monthlyIncomeCentavos,
        monthlyObligationsCentavos: joel.monthlyObligationsCentavos,
        consentCreditBureau: true,
        consentDataProcessing: true,
        consentTerms: true,
      });
      const submitted = await submitApplication(app, tokens.paolo, draft.id);
      expect(submitted.status).toBe('REFERRED');

      await ask(draft.id).expect(201);

      const told = (await listForCustomer(app, 'CUS-0002')).find(
        (one) => one.id === draft.id,
      )!;
      expect(told).toMatchObject({
        channel: 'STAFF_ASSISTED',
        borrowerStatus: 'STATEMENTS_NEEDED',
        statements: { months: 3, receivedAt: null },
      });
    });

    /** Scenario: No recommendation while statements are awaited. */
    it('accepts no recommendation while the statements are awaited, and offers the officer nothing', async () => {
      const asked = await joelAsked();

      const refused = await act(asked.id, 'recommendation')
        .send(recommendation)
        .expect(409);

      expect(problem(refused).type).toBe('/problems/wrong-state');
      const application = await open(asked.id);
      expect(application.status).toBe('STATEMENTS_REQUESTED');
      expect(application.review.actions).toEqual([]);
      expect(application.statementActions).toEqual({
        canRequest: false,
        canRunAnalysis: false,
      });
      expect(application.recommendation).toBeNull();
    });

    /** Scenario: One request for an application. */
    it('refuses a second request, while the first is awaited and after it was answered', async () => {
      const asked = await joelAsked();
      expect(problem(await ask(asked.id).expect(409)).type).toBe(
        '/problems/wrong-state',
      );

      await report(asked.id).expect(200);
      const refused = await ask(asked.id).expect(409);

      expect(problem(refused).detail).toBe(
        'Bank statements were already asked for on this application.',
      );
      expect(await requests(asked.id)).toHaveLength(1);
    });

    it('makes one request when two are sent at once', async () => {
      const referred = await joelReferred();

      const answers = await sendTogether(app, referred.id, [
        ask(referred.id),
        ask(referred.id),
      ]);

      expect(answers.map((one) => one.status).sort()).toEqual([201, 409]);
      expect(await requests(referred.id)).toHaveLength(1);
      expect(
        actions(await open(referred.id)).filter(
          (action) => action === 'STATEMENTS_REQUESTED',
        ),
      ).toHaveLength(1);
    });

    /** Scenario: Returned by an approver afterwards. */
    it('keeps the request and its analysis when an approver returns the case, and allows no second request', async () => {
      const analysed = await joelAnalysed();
      await act(analysed.id, 'recommendation').send(recommendation).expect(200);
      await act(analysed.id, 'return', 'rina')
        .send({ note: 'Please confirm the employment date.' })
        .expect(200);

      const application = await open(analysed.id);

      expect(application.status).toBe('REFERRED');
      expect(application.statements?.analysis?.result).toBe('CONFIRMED');
      expect(application.statementActions).toEqual({
        canRequest: false,
        canRunAnalysis: false,
      });
      await ask(analysed.id).expect(409);
    });
  });

  // ---------------------------------------------------------- receiving

  describe('the borrower’s app hands the statements over', () => {
    /** Scenario: Joel Reyes's statements confirm his income. */
    it('records the receipt and the analysis, and returns the application to review', async () => {
      const asked = await joelReferred();
      const referred = await open(asked.id);
      await ask(asked.id).expect(201);
      const before = await open(asked.id);

      const response = await report(asked.id).expect(200);

      const told = response.body as BorrowerApplicationView;
      expect(told.borrowerStatus).toBe('RECEIVED');
      const application = await open(asked.id);
      expect(application.status).toBe('REFERRED');
      expect(application.statements).toEqual({
        months: 3,
        requestedBy: {
          id: expect.any(String) as string,
          fullName: 'Paolo Tan',
        },
        requestedAt: now.toISOString(),
        receivedAt: now.toISOString(),
        analysis: {
          result: 'CONFIRMED',
          monthsCovered: 3,
          averageMonthlyIncomeCentavos: 5_480_000,
          declaredMonthlyIncomeCentavos: 5_600_000,
          tolerancePercent: 10,
          policyVersion: 'v2',
          accountReference: 'SAV-10007356',
          provider: {
            provider: 'simulated-customer-profile',
            mode: 'simulated',
          },
          analysedAt: now.toISOString(),
        },
      });
      expect(application.statementActions).toEqual({
        canRequest: false,
        canRunAnalysis: false,
      });
      // The case is back with the officer, who may do what he could
      // before he asked, which is to recommend.
      expect(referred.review.actions.length).toBeGreaterThan(0);
      expect(application.review.actions).toEqual(referred.review.actions);

      const added = application.history.slice(before.history.length);
      expect(added).toHaveLength(2);
      expect(added[0]).toMatchObject({
        action: 'STATEMENTS_RECEIVED',
        actor: { name: 'WhiteBank app (simulated)', role: 'CHANNEL_APP' },
        fromStatus: 'STATEMENTS_REQUESTED',
        toStatus: 'REFERRED',
        summary:
          "Joel Reyes gave the last 3 months of bank statements in the WhiteBank app (simulated). No file is uploaded or kept: the statements are the bank's own records of the customer's account.",
        simulated: true,
      });
      expect(added[1]).toMatchObject({
        action: 'STATEMENT_ANALYSIS_RECORDED',
        actor: { id: null, name: 'System', role: null },
        fromStatus: 'REFERRED',
        toStatus: 'REFERRED',
        summary:
          'Statement analysis by simulated-customer-profile: 3 of 3 months covered, an average monthly income of ₱54,800.00 against ₱56,000.00 declared. Income confirmed: a declared income may be at most 10% above the average (policy v2).',
        simulated: true,
      });

      // The automated decision is not made again.
      expect(application.decisionCount).toBe(1);
      expect(application.decision).toEqual(before.decision);
    });

    it('lets the officer recommend with the reason the analysis supports, once it is back', async () => {
      const analysed = await joelAnalysed();

      const recommended = (
        await act(analysed.id, 'recommendation')
          .send(recommendation)
          .expect(200)
      ).body as ApplicationView;

      expect(recommended.status).toBe('RECOMMENDED');
      expect(recommended.recommendation).toMatchObject({
        amountCentavos: 12_000_000,
        tenorMonths: 36,
      });
      // What the recommendation rests on is still with the case.
      expect(recommended.statements?.analysis?.result).toBe('CONFIRMED');
    });

    /** Scenario: A declared income the statements do not bear out. */
    it('does not confirm ₱95,000.00 declared against statements that average ₱78,000.00', async () => {
      const referred = await fromApp(
        mariaFromApp({ declaredMonthlyIncomeCentavos: 9_500_000 }),
      );
      expect((await open(referred.id)).status).toBe('REFERRED');
      await ask(referred.id).expect(201);

      await report(referred.id, 'CUS-0001').expect(200);

      const application = await open(referred.id);
      expect(application.statements?.analysis).toMatchObject({
        result: 'NOT_CONFIRMED',
        monthsCovered: 3,
        averageMonthlyIncomeCentavos: 7_800_000,
        declaredMonthlyIncomeCentavos: 9_500_000,
        accountReference: 'SAV-10004821',
      });
      expect(last(application).summary).toContain(
        'an average monthly income of ₱78,000.00 against ₱95,000.00 declared. Income not confirmed:',
      );
    });

    /** Scenario: What the borrower is told. */
    it('tells the borrower that statements are needed, then that they were received, and never the analysis', async () => {
      const asked = await joelAsked();

      const waiting = (await listForCustomer(app, 'CUS-0002'))[0];
      expect(waiting.borrowerStatus).toBe('STATEMENTS_NEEDED');
      expect(waiting.statements).toEqual({
        months: 3,
        requestedAt: now.toISOString(),
        receivedAt: null,
      });

      await report(asked.id).expect(200);

      const received = (await listForCustomer(app, 'CUS-0002'))[0];
      expect(received.borrowerStatus).toBe('RECEIVED');
      expect(received.statements).toEqual({
        months: 3,
        requestedAt: now.toISOString(),
        receivedAt: now.toISOString(),
      });
      for (const told of [waiting, received]) {
        const text = JSON.stringify(told);
        for (const hidden of [
          'CONFIRMED',
          'analysis',
          '5480000',
          'tolerance',
          'Paolo',
          'R-THIN-FILE',
          '612',
        ]) {
          expect(text).not.toContain(hidden);
        }
      }
    });

    /** Scenario: Another customer's application. */
    it('answers a report that names another customer as not found, and goes on waiting', async () => {
      const asked = await joelAsked();

      const refused = await report(asked.id, 'CUS-0001').expect(404);

      expect(problem(refused).type).toBe('/problems/not-found');
      const application = await open(asked.id);
      expect(application.status).toBe('STATEMENTS_REQUESTED');
      expect(application.statements?.receivedAt).toBeNull();
    });

    it('answers an application that does not exist as not found, and a report that names nobody as not valid', async () => {
      await report('6f1c2e0a-0000-4000-8000-000000000001').expect(404);

      const asked = await joelAsked();
      const refused = await http()
        .post(`/api/channel/applications/${asked.id}/statements`)
        .set(asChannel)
        .send({})
        .expect(400);
      expect(problem(refused).type).toBe('/problems/validation-failed');
      expect((await open(asked.id)).status).toBe('STATEMENTS_REQUESTED');
    });

    /** Scenario: Statements nobody asked for. */
    it('refuses statements nobody asked for', async () => {
      const referred = await joelReferred();

      const refused = await report(referred.id).expect(409);

      expect(problem(refused).type).toBe('/problems/wrong-state');
      expect(await requests(referred.id)).toEqual([]);
      expect((await open(referred.id)).status).toBe('REFERRED');
    });

    /** Scenario: Reported twice. */
    it('answers a second report as the application stands, asks the service nothing and records nothing', async () => {
      const analysed = await joelAnalysed();
      const before = await open(analysed.id);
      // If the service were asked again, it would use this up.
      await outside.customerProfile.setNextCall('OUTAGE');

      const again = await report(analysed.id).expect(200);

      expect((again.body as BorrowerApplicationView).borrowerStatus).toBe(
        'RECEIVED',
      );
      expect(
        await outside.customerProfile.get<{ nextCall: string }>('/control'),
      ).toMatchObject({ nextCall: 'OUTAGE' });
      const after = await open(analysed.id);
      expect(after.history).toHaveLength(before.history.length);
      expect(after.statements).toEqual(before.statements);
    });

    /** Scenario: Reported twice at the same moment. */
    it('records one receipt and one analysis when two reports arrive at once', async () => {
      const asked = await joelAsked();

      const answers = await sendTogether(app, asked.id, [
        report(asked.id),
        report(asked.id),
      ]);

      expect(answers.map((one) => one.status)).toEqual([200, 200]);
      const made = actions(await open(asked.id));
      expect(made.filter((one) => one === 'STATEMENTS_RECEIVED')).toHaveLength(
        1,
      );
      expect(
        made.filter((one) => one === 'STATEMENT_ANALYSIS_RECORDED'),
      ).toHaveLength(1);
    });

    /** Scenario: Staff may not report statements. */
    it.each<StaffName>(['paolo', 'rina', 'marco', 'ella'])(
      'refuses %s on the route of the borrower’s app',
      async (who) => {
        const asked = await joelAsked();

        await http()
          .post(`/api/channel/applications/${asked.id}/statements`)
          .set(bearer(tokens[who]))
          .send({ customerReference: 'CUS-0002' })
          .expect(403);

        expect((await open(asked.id)).status).toBe('STATEMENTS_REQUESTED');
      },
    );
  });

  // ------------------------------------------- an analysis not available

  describe('an analysis that could not be made', () => {
    /** Scenario: The service is down when the statements arrive. */
    it('still receives the statements, records the analysis as not available, and returns the application to review', async () => {
      const asked = await joelAsked();
      await outside.customerProfile.setNextCall('OUTAGE');

      await report(asked.id).expect(200);

      const application = await open(asked.id);
      expect(application.status).toBe('REFERRED');
      expect(application.statements).toMatchObject({
        receivedAt: now.toISOString(),
        analysis: {
          result: 'UNAVAILABLE',
          monthsCovered: null,
          averageMonthlyIncomeCentavos: null,
          declaredMonthlyIncomeCentavos: 5_600_000,
          tolerancePercent: 10,
          policyVersion: 'v2',
          accountReference: null,
          provider: null,
          analysedAt: now.toISOString(),
        },
      });
      expect(application.statementActions).toEqual({
        canRequest: false,
        canRunAnalysis: true,
      });
      expect(last(application)).toMatchObject({
        action: 'STATEMENT_ANALYSIS_UNAVAILABLE',
        actor: { name: 'System' },
        summary:
          'The customer profile service gave no answer that could be used, so the bank statements were not analysed. The analysis can be run again.',
        simulated: true,
      });
      // The borrower is told they were received, and nothing more.
      expect((await listForCustomer(app, 'CUS-0002'))[0].borrowerStatus).toBe(
        'RECEIVED',
      );
    });

    it('treats a service that does the work and never answers the same way', async () => {
      const asked = await joelAsked();
      await outside.customerProfile.setNextCall('TIMEOUT');

      await withShortWait(app, () => report(asked.id).expect(200));

      expect((await open(asked.id)).statements?.analysis?.result).toBe(
        'UNAVAILABLE',
      );
    });

    /** Scenario: Paolo Tan runs it again. */
    it('is made when the officer runs it again and the service answers', async () => {
      const notAnalysed = await joelNotAnalysed();
      const before = await open(notAnalysed.id);

      const application = (await runAgain(notAnalysed.id).expect(200))
        .body as ApplicationView;

      expect(application.status).toBe('REFERRED');
      expect(application.statements?.analysis).toMatchObject({
        result: 'CONFIRMED',
        monthsCovered: 3,
        averageMonthlyIncomeCentavos: 5_480_000,
        accountReference: 'SAV-10007356',
        provider: { provider: 'simulated-customer-profile', mode: 'simulated' },
      });
      // When they were received does not change.
      expect(application.statements?.receivedAt).toBe(
        before.statements?.receivedAt,
      );
      expect(application.history).toHaveLength(before.history.length + 1);
      expect(last(application).action).toBe('STATEMENT_ANALYSIS_RECORDED');
      expect(application.statementActions?.canRunAnalysis).toBe(false);
    });

    /** Scenario: Still no answer. */
    it('is refused with 503, and records nothing, while the service still gives no answer', async () => {
      const notAnalysed = await joelNotAnalysed();
      const before = await open(notAnalysed.id);
      await outside.customerProfile.setNextCall('TIMEOUT');

      const refused = await withShortWait(app, () =>
        runAgain(notAnalysed.id).expect(503),
      );

      expect(problem(refused).type).toBe('/problems/service-unavailable');
      const after = await open(notAnalysed.id);
      expect(after.statements).toEqual(before.statements);
      expect(after.history).toHaveLength(before.history.length);
      // And it can be sent again.
      await runAgain(notAnalysed.id).expect(200);
    });

    /** Scenario: Only a loan officer may run it again. */
    it('may be run again by a loan officer only', async () => {
      const notAnalysed = await joelNotAnalysed();

      for (const who of ['rina', 'marco', 'ella'] as StaffName[]) {
        await runAgain(notAnalysed.id, who).expect(403);
      }
      await http()
        .post(`/api/applications/${notAnalysed.id}/statement-analysis`)
        .set(asChannel)
        .expect(403);
      await http()
        .post(`/api/applications/${notAnalysed.id}/statement-analysis`)
        .expect(401);

      expect((await open(notAnalysed.id)).statements?.analysis?.result).toBe(
        'UNAVAILABLE',
      );
    });

    /** Scenario: Nothing to run again. */
    it('has nothing to run again once it was made, before the statements are received, and when none were asked for', async () => {
      const analysed = await joelAnalysed();
      const asked = await joelAsked();
      const never = await joelReferred();

      for (const one of [analysed, asked, never]) {
        const refused = await runAgain(one.id).expect(409);
        expect(problem(refused).type).toBe('/problems/wrong-state');
      }
      await runAgain('6f1c2e0a-0000-4000-8000-000000000001').expect(404);
    });

    /** Scenario: An application that has left review. */
    it('is not run again once the case has left review: what a recommendation and a decision rested on stays as it was', async () => {
      const notAnalysed = await joelNotAnalysed();
      await act(notAnalysed.id, 'recommendation')
        .send({ ...recommendation, reasonCode: 'RV-NEW-INFORMATION' })
        .expect(200);
      const recommended = await open(notAnalysed.id);
      expect(recommended.status).toBe('RECOMMENDED');
      // Not offered, and refused if asked for all the same.
      expect(recommended.statementActions).toEqual({
        canRequest: false,
        canRunAnalysis: false,
      });

      const refused = await runAgain(notAnalysed.id).expect(409);

      expect(problem(refused).type).toBe('/problems/wrong-state');
      await act(notAnalysed.id, 'approve', 'rina').expect(200);
      await runAgain(notAnalysed.id).expect(409);
      const after = await open(notAnalysed.id);
      expect(after.status).toBe('APPROVED');
      expect(after.statementActions).toEqual({
        canRequest: false,
        canRunAnalysis: false,
      });
      expect(after.statements?.analysis?.result).toBe('UNAVAILABLE');
      expect(actions(after)).not.toContain('STATEMENT_ANALYSIS_RECORDED');
      // No entry claims a status the application was not in.
      for (const entry of after.history) {
        if (entry.action.startsWith('STATEMENT_ANALYSIS')) {
          expect([entry.fromStatus, entry.toStatus]).toEqual([
            'REFERRED',
            'REFERRED',
          ]);
        }
      }
    });

    it('may be run again when an approver has returned the case to review', async () => {
      const notAnalysed = await joelNotAnalysed();
      await act(notAnalysed.id, 'recommendation')
        .send({ ...recommendation, reasonCode: 'RV-NEW-INFORMATION' })
        .expect(200);
      await act(notAnalysed.id, 'return', 'rina')
        .send({ note: 'Please run the statement analysis first.' })
        .expect(200);

      const application = (await runAgain(notAnalysed.id).expect(200))
        .body as ApplicationView;

      expect(application.status).toBe('REFERRED');
      expect(application.statements?.analysis?.result).toBe('CONFIRMED');
    });

    it('makes one analysis when it is run again twice at once', async () => {
      const notAnalysed = await joelNotAnalysed();

      const answers = await sendTogether(app, notAnalysed.id, [
        runAgain(notAnalysed.id),
        runAgain(notAnalysed.id),
      ]);

      expect(answers.map((one) => one.status).sort()).toEqual([200, 409]);
      expect(
        actions(await open(notAnalysed.id)).filter(
          (one) => one === 'STATEMENT_ANALYSIS_RECORDED',
        ),
      ).toHaveLength(1);
    });
  });

  // ------------------------------------------- what the service holds

  describe('statements that cover fewer months than were asked for', () => {
    let short: OutsideService;
    let other: TestApi;

    beforeAll(async () => {
      // The same service, started on a state in which Joel Reyes has two
      // months of income, each far above what he declared.
      const state = outside.customerProfile.readState<{
        customers: { customerReference: string; incomeMonths?: unknown }[];
      }>()!;
      short = await startOutside('customer-profile', {
        state: {
          ...state,
          customers: state.customers.map((customer) =>
            customer.customerReference === 'CUS-0002'
              ? {
                  ...customer,
                  incomeMonths: [
                    { month: '2026-10', incomeCentavos: 9_000_000 },
                    { month: '2026-11', incomeCentavos: 9_000_000 },
                  ],
                }
              : customer,
          ),
        },
      });
      other = await startEditionTwo({
        clock: new TestClock(now),
        env: { ...outside.env, CUSTOMER_PROFILE_URL: short.url },
      });
    });
    afterAll(async () => {
      await other.close();
      await short.stop();
    });

    /** Scenario: Fewer months than were asked for. */
    it('confirms nothing, whatever the average', async () => {
      const referred = await joelReferred(other);
      await act(referred.id, 'statement-request', 'paolo', other).expect(201);

      await report(referred.id, 'CUS-0002', other).expect(200);

      const application = await open(referred.id, 'paolo', other);
      expect(application.statements?.analysis).toMatchObject({
        result: 'NOT_CONFIRMED',
        monthsCovered: 2,
        averageMonthlyIncomeCentavos: 9_000_000,
      });
      expect(last(application).summary).toContain(
        '2 of 3 months covered, an average monthly income of ₱90,000.00 against ₱56,000.00 declared. Income not confirmed:',
      );
    });
  });

  // ------------------------------------ an answer that cannot be used

  describe('an answer from the service that cannot be used', () => {
    let standIn: Server;
    let other: TestApi;

    beforeAll(async () => {
      // In front of the real service: every call is passed on as it is,
      // and the analysis comes back as the service gave it, less its
      // account.
      const real = outside.env.CUSTOMER_PROFILE_URL;
      standIn = createServer((incoming, outgoing) => {
        void (async () => {
          const sent: Buffer[] = [];
          for await (const chunk of incoming) sent.push(chunk as Buffer);
          const headers = new Headers();
          for (const [name, value] of Object.entries(incoming.headers)) {
            if (
              typeof value === 'string' &&
              !['host', 'connection', 'content-length'].includes(name)
            ) {
              headers.set(name, value);
            }
          }
          const answer = await fetch(`${real}${incoming.url}`, {
            method: incoming.method,
            headers,
            body: sent.length > 0 ? Buffer.concat(sent) : undefined,
          });
          const text = await answer.text();
          const analysis =
            answer.ok && incoming.url?.includes('/statement-analysis');
          outgoing
            .writeHead(answer.status, { 'content-type': 'application/json' })
            .end(
              analysis
                ? JSON.stringify({
                    ...(JSON.parse(text) as object),
                    accountReference: null,
                  })
                : text,
            );
        })().catch(() => outgoing.writeHead(502).end());
      });
      await new Promise<void>((resolve) =>
        standIn.listen(0, '127.0.0.1', resolve),
      );
      other = await startEditionTwo({
        clock: new TestClock(now),
        env: {
          ...outside.env,
          CUSTOMER_PROFILE_URL: `http://127.0.0.1:${(standIn.address() as AddressInfo).port}`,
        },
      });
    });
    afterAll(async () => {
      await other.close();
      await new Promise((resolve) => standIn.close(resolve));
    });

    /** Scenario: An answer that cannot be used. */
    it('is treated as no answer: the statements are received, nothing of it is stored, and the analysis can be run again', async () => {
      const referred = await joelReferred(other);
      await act(referred.id, 'statement-request', 'paolo', other).expect(201);

      await report(referred.id, 'CUS-0002', other).expect(200);

      const application = await open(referred.id, 'paolo', other);
      expect(application.status).toBe('REFERRED');
      expect(application.statements?.analysis).toMatchObject({
        result: 'UNAVAILABLE',
        monthsCovered: null,
        averageMonthlyIncomeCentavos: null,
        accountReference: null,
        provider: null,
      });
      expect(application.statementActions?.canRunAnalysis).toBe(true);
      // And running it again against the same answer records nothing.
      await act(referred.id, 'statement-analysis', 'paolo', other).expect(503);
      expect(
        (await open(referred.id, 'paolo', other)).statements?.analysis?.result,
      ).toBe('UNAVAILABLE');
    });
  });

  // ------------------------------------------------------- the database

  describe('what the database keeps', () => {
    const refusal = (run: Promise<unknown>) =>
      run.then(
        () => 'accepted',
        (error: { message: string }) => error.message,
      );

    it('holds one request for an application, and refuses a second', async () => {
      const asked = await joelAsked();
      const [row] = await requests(asked.id);

      expect(
        await refusal(
          database.query(
            `INSERT INTO statement_requests (application_id, months, requested_by, requested_at)
             VALUES ($1, 3, $2, now())`,
            [asked.id, row.requested_by],
          ),
        ),
      ).toContain('statement_requests_one_per_application');
    });

    it('refuses to remove a request, to change who asked, to move or remove a receipt, and to change an analysis that was made', async () => {
      const analysed = await joelAnalysed();
      const where = 'WHERE application_id = $1';
      const attempts: [string, string][] = [
        [`DELETE FROM statement_requests ${where}`, 'DELETE is not allowed'],
        [
          `UPDATE statement_requests SET months = 6 ${where}`,
          'who asked, for how many months and when cannot be changed',
        ],
        [
          `UPDATE statement_requests SET received_at = received_at + interval '1 day' ${where}`,
          'a receipt is recorded once',
        ],
        [
          `UPDATE statement_requests SET received_at = NULL ${where}`,
          'a receipt is recorded once',
        ],
        [
          `UPDATE statement_requests SET analysis_result = 'NOT_CONFIRMED' ${where}`,
          'an analysis that was made cannot be changed',
        ],
        [
          `UPDATE statement_requests SET average_monthly_income_centavos = 1 ${where}`,
          'an analysis that was made cannot be changed',
        ],
      ];

      for (const [statement, why] of attempts) {
        expect(
          await refusal(database.query(statement, [analysed.id])),
        ).toContain(why);
      }
      expect(
        await refusal(database.query('TRUNCATE statement_requests')),
      ).toContain('TRUNCATE is not allowed');
      expect((await requests(analysed.id))[0]).toMatchObject({
        months: 3,
        analysis_result: 'CONFIRMED',
        average_monthly_income_centavos: '5480000',
      });
    });

    it('refuses a status of waiting for statements with approved terms, and an analysis confirmed on fewer months', async () => {
      const asked = await joelAsked();

      expect(
        await refusal(
          database.query(
            `UPDATE applications SET approved_amount_centavos = 1, approved_tenor_months = 1,
               approved_monthly_rate_bp = 1, approved_grade = 'A' WHERE id = $1`,
            [asked.id],
          ),
        ),
      ).toContain('applications_approved_terms_follow_status');
      expect(
        await refusal(
          database.query(
            `UPDATE statement_requests SET received_at = now(), analysis_result = 'CONFIRMED',
               months_covered = 2, average_monthly_income_centavos = 1,
               declared_monthly_income_centavos = 1, tolerance_percent = 10,
               policy_version = 'v2', account_reference = 'SAV-1',
               analysis_provider = 'x', analysis_mode = 'simulated', analysed_at = now()
             WHERE application_id = $1`,
            [asked.id],
          ),
        ),
      ).toContain('statement_requests_confirmed_covers_every_month');
    });
  });

  // -------------------------------------------------------- edition 1.0

  describe('edition 1.0', () => {
    let first: TestApi;

    beforeAll(async () => {
      first = await startApi({ clock: new TestClock(now) });
    });
    afterAll(async () => {
      await first.close();
    });

    /** Scenario: The routes are not found in edition 1.0. */
    it('has none of the three routes, whoever asks, and no statements part on an application', async () => {
      const joel = applicants['Joel Reyes'];
      const draft = await createApplication(first, tokens.paolo, {
        applicantId: joel.id,
        productCode: 'PL',
        requestedAmountCentavos: 20_000_000,
        requestedTenorMonths: 36,
        declaredMonthlyIncomeCentavos: joel.monthlyIncomeCentavos,
        monthlyObligationsCentavos: joel.monthlyObligationsCentavos,
        consentCreditBureau: true,
        consentDataProcessing: true,
        consentTerms: true,
      });
      const referred = await submitApplication(first, tokens.paolo, draft.id);
      expect(referred.status).toBe('REFERRED');

      const routes = [
        `/api/applications/${draft.id}/statement-request`,
        `/api/applications/${draft.id}/statement-analysis`,
        `/api/channel/applications/${draft.id}/statements`,
      ];
      for (const route of routes) {
        for (const headers of [bearer(tokens.paolo), {}]) {
          const refused = await http(first)
            .post(route)
            .set(headers)
            .send({ customerReference: 'CUS-0002' })
            .expect(404);
          expect(problem(refused).type).toBe('/problems/not-found');
        }
      }

      const application = await open(draft.id, 'paolo', first);
      expect(application.status).toBe('REFERRED');
      expect(application).not.toHaveProperty('statements');
      expect(application).not.toHaveProperty('statementActions');
    });
  });
});
