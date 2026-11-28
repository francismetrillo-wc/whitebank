import {
  CREDIT_BUREAU_PORT,
  type CreditBureauPort,
  ProviderUnavailableError,
  SCREENING_PORT,
  type ScreeningPort,
  type SubjectIdentity,
} from '@whitebank/contracts';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  ApplicantView,
  ApplicationView,
} from '../src/applications/application.types';
import type { ProblemDetails } from '../src/common/problem-details';
import type { SimulatorSettingView } from '../src/simulators/simulator-switches.service';
import {
  bearer,
  clearLendingData,
  createApplication,
  seededApplicants,
  setNextCall,
  SHORT_WAIT_MS,
  signInEveryone,
  STAFF,
  type StaffName,
  startApi,
  submitApplication,
  type TestApi,
  TestClock,
  withShortWait,
} from './support/api';

/**
 * Spec: openspec/specs/simulated-services/spec.md
 * ("A simulated service can be made to fail once").
 */
describe('Simulated services: the failure switch (HTTP, real PostgreSQL)', () => {
  const now = new Date('2026-12-01T02:00:00.000Z');
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  let applicants: Record<string, ApplicantView>;

  beforeAll(async () => {
    app = await startApi({ clock: new TestClock(now) });
    database = app.get(DataSource);
    tokens = await signInEveryone(app);
    applicants = await seededApplicants(app, tokens.paolo);
  });

  beforeEach(async () => {
    await clearLendingData(app);
  });

  afterAll(async () => {
    await clearLendingData(app);
    await app.close();
  });

  // ---------------------------------------------------------------- helpers

  const http = () => request(app.getHttpServer());
  const settings = async (as: StaffName = 'paolo') =>
    (await http().get('/api/simulation').set(bearer(tokens[as])).expect(200))
      .body as SimulatorSettingView[];
  const put = (service: string, body: object, as: StaffName = 'paolo') =>
    http().put(`/api/simulation/${service}`).set(bearer(tokens[as])).send(body);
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
  const submit = (application: ApplicationView) =>
    submitApplication(app, tokens.paolo, application.id);
  const codes = (application: ApplicationView): string[] =>
    (application.decision?.reasons ?? []).map((each) => each.code);
  const maria: SubjectIdentity = {
    reference: 'APL-0001',
    fullName: 'Maria Santos',
    dateOfBirth: '1995-03-14',
  };

  // ------------------------------------------------------------ the settings

  // Spec: "Both services answer normally to begin with" (four of them now).
  it('has every service answering normally to begin with', async () => {
    // What a freshly migrated database holds: the column's own default.
    const defaults = await database.query<{ column_default: string }[]>(
      `SELECT column_default FROM information_schema.columns
       WHERE table_name = 'simulator_settings' AND column_name = 'next_call'`,
    );
    expect(defaults[0].column_default).toContain("'OK'");

    // In the order a loan meets them.
    expect(await settings('marco')).toEqual([
      { service: 'CREDIT_BUREAU', nextCall: 'OK' },
      { service: 'SCREENING', nextCall: 'OK' },
      { service: 'CORE_BANKING', nextCall: 'OK' },
      { service: 'DISBURSEMENT', nextCall: 'OK' },
    ]);
  });

  it.each(Object.keys(STAFF) as StaffName[])(
    'lets %s read the settings, arm an outage and set it back',
    async (name) => {
      expect(await settings(name)).toHaveLength(4);

      const armed = await put('CREDIT_BUREAU', { nextCall: 'OUTAGE' }, name);
      expect(armed.status).toBe(200);
      expect(armed.body).toEqual({
        service: 'CREDIT_BUREAU',
        nextCall: 'OUTAGE',
      });
      expect(await settings(name)).toContainEqual({
        service: 'CREDIT_BUREAU',
        nextCall: 'OUTAGE',
      });

      const back = await put('CREDIT_BUREAU', { nextCall: 'OK' }, name);
      expect(back.status).toBe(200);
      expect(await settings(name)).toContainEqual({
        service: 'CREDIT_BUREAU',
        nextCall: 'OK',
      });
    },
  );

  it('records who set a switch, and when', async () => {
    await setNextCall(app, tokens.ella, 'SCREENING', 'TIMEOUT');

    const rows = await database.query<
      { username: string; updated_at: Date; tenant_id: string }[]
    >(
      `SELECT u.username, s.updated_at, s.tenant_id
       FROM simulator_settings s JOIN users u ON u.id = s.updated_by_user_id
       WHERE s.service = 'SCREENING'`,
    );
    expect(rows).toEqual([
      { username: 'ella.reyes', updated_at: now, tenant_id: 'whitebank' },
    ]);
  });

  it('refuses a service it does not have, and a behaviour it does not know', async () => {
    expectProblem(
      await put('E_SIGNATURE', { nextCall: 'OUTAGE' }),
      404,
      '/problems/not-found',
    );

    const unknownBehaviour = await put('CREDIT_BUREAU', {
      nextCall: 'EXPLODE',
    });
    expectProblem(unknownBehaviour, 400, '/problems/validation-failed');
    expect((unknownBehaviour.body as ProblemDetails).errors).toEqual([
      expect.objectContaining({ field: 'nextCall' }),
    ]);

    expectProblem(
      await put('CREDIT_BUREAU', {}),
      400,
      '/problems/validation-failed',
    );
    // Nothing was armed by a refused request.
    expect(await settings()).toEqual([
      { service: 'CREDIT_BUREAU', nextCall: 'OK' },
      { service: 'SCREENING', nextCall: 'OK' },
      { service: 'CORE_BANKING', nextCall: 'OK' },
      { service: 'DISBURSEMENT', nextCall: 'OK' },
    ]);
  });

  it('asks a caller with no session to sign in, and arms nothing', async () => {
    expectProblem(
      await http().get('/api/simulation'),
      401,
      '/problems/not-signed-in',
    );
    expectProblem(
      await http()
        .put('/api/simulation/CREDIT_BUREAU')
        .send({ nextCall: 'OUTAGE' }),
      401,
      '/problems/not-signed-in',
    );

    expect(await settings()).toContainEqual({
      service: 'CREDIT_BUREAU',
      nextCall: 'OK',
    });
  });

  // ------------------------------------------------- a failure, used once

  it('uses an armed outage up on one call: the next application is decided with the bureau', async () => {
    const first = await draft('Maria Santos', 15_000_000, 24);
    const second = await draft('Joel Reyes', 20_000_000, 36);
    await setNextCall(app, tokens.ella, 'CREDIT_BUREAU', 'OUTAGE');

    const withoutBureau = await submit(first);
    const withBureau = await submit(second);

    expect(codes(withoutBureau)).toEqual(['R-BUREAU-UNAVAILABLE']);
    expect(withoutBureau.decision?.inputs.bureau.status).toBe('UNAVAILABLE');
    expect(withBureau.decision?.inputs.bureau.status).toBe('ANSWERED');
    expect(withBureau.decision).toMatchObject({ score: 612, complete: true });
    expect(await settings()).toContainEqual({
      service: 'CREDIT_BUREAU',
      nextCall: 'OK',
    });
  });

  it('treats a timeout as unavailable once the waiting time is over, and waits no longer', async () => {
    const usualWaitMs = Number(process.env.PROVIDER_TIMEOUT_MS);
    const application = await draft('Maria Santos', 15_000_000, 24);
    await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'TIMEOUT');

    const started = Date.now();
    const decided = await withShortWait(app, () => submit(application));
    const took = Date.now() - started;

    expect(decided.decision?.inputs.bureau).toEqual({
      status: 'UNAVAILABLE',
      reason: 'TIMEOUT',
    });
    expect(codes(decided)).toEqual(['R-BUREAU-UNAVAILABLE']);
    // It waited the whole waiting time (a timer may fire a moment early)...
    expect(took).toBeGreaterThanOrEqual(SHORT_WAIT_MS - 10);
    // ...and then stopped waiting. The simulator itself never answers, so
    // without the waiting time this request would not end at all. It ended
    // well before the waiting time these tests usually run with, so the
    // wait that ended it was the one set for this request. (The bound is
    // loose on purpose: a tighter one would fail on a slow machine.)
    expect(SHORT_WAIT_MS * 5).toBeLessThanOrEqual(usualWaitMs);
    expect(took).toBeLessThan(usualWaitMs);
    // The switch is used up by a timeout as well.
    expect(await settings()).toContainEqual({
      service: 'CREDIT_BUREAU',
      nextCall: 'OK',
    });
  });

  it('does not make the other service wait: only the one that timed out is missing', async () => {
    const application = await draft('Ramon Cruz', 5_000_000, 12);
    await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'TIMEOUT');

    const decided = await withShortWait(app, () => submit(application));

    // The screening service answered, and its answer was used.
    expect(decided.status).toBe('DECLINED');
    expect(codes(decided)).toEqual(['K-SANCTIONS']);
  });

  it('answers normally once a failure is disarmed', async () => {
    const application = await draft('Maria Santos', 15_000_000, 24);
    await setNextCall(app, tokens.rina, 'SCREENING', 'OUTAGE');
    await setNextCall(app, tokens.rina, 'SCREENING', 'OK');

    const decided = await submit(application);

    expect(decided.status).toBe('AUTO_APPROVED');
    expect(decided.decision?.inputs.screening.status).toBe('ANSWERED');
    expect(decided.decision?.score).toBe(742);
  });

  it('arms each service separately', async () => {
    const application = await draft('Maria Santos', 15_000_000, 24);
    await setNextCall(app, tokens.paolo, 'SCREENING', 'OUTAGE');

    const decided = await submit(application);

    expect(codes(decided)).toEqual(['R-SCREENING-UNAVAILABLE']);
    expect(decided.decision?.inputs.bureau.status).toBe('ANSWERED');
  });

  // ------------------------------------------- calls that arrive together

  it('fails exactly one of several calls that arrive together', async () => {
    const bureau = app.get<CreditBureauPort>(CREDIT_BUREAU_PORT);
    const screening = app.get<ScreeningPort>(SCREENING_PORT);

    for (let round = 1; round <= 5; round++) {
      await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'OUTAGE');
      await setNextCall(app, tokens.paolo, 'SCREENING', 'OUTAGE');

      const bureauCalls = await Promise.allSettled([
        bureau.getReport(maria),
        bureau.getReport(maria),
        bureau.getReport(maria),
        bureau.getReport(maria),
      ]);
      const screeningCalls = await Promise.allSettled([
        screening.screen(maria),
        screening.screen(maria),
        screening.screen(maria),
        screening.screen(maria),
      ]);

      for (const calls of [bureauCalls, screeningCalls]) {
        const failed = calls.filter((call) => call.status === 'rejected');
        expect(failed).toHaveLength(1);
        expect(failed[0].reason).toBeInstanceOf(ProviderUnavailableError);
        expect(
          calls.filter((call) => call.status === 'fulfilled'),
        ).toHaveLength(3);
      }
    }
  });

  it('refers exactly one of two applications submitted together while an outage is armed', async () => {
    for (let round = 1; round <= 3; round++) {
      const first = await draft('Maria Santos', 15_000_000, 24);
      const second = await draft('Maria Santos', 15_000_000, 24);
      await setNextCall(app, tokens.paolo, 'CREDIT_BUREAU', 'OUTAGE');

      const decided = await Promise.all([submit(first), submit(second)]);

      expect(decided.map((each) => each.status).sort()).toEqual([
        'AUTO_APPROVED',
        'REFERRED',
      ]);
    }
  });
});
