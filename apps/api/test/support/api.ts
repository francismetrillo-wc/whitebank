import type { INestApplication, Type } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type CoreBankingPort,
  type LoanAccount,
  type OpenLoanAccountRequest,
  ProviderUnavailableError,
} from '@whitebank/contracts';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import type {
  ApplicantView,
  ApplicationView,
} from '../../src/applications/application.types';
import type { SignInResponse } from '../../src/auth/sign-in.dto';
import { Clock } from '../../src/common/clock';
import {
  type EnvironmentVariables,
  validateEnv,
} from '../../src/config/env.validation';

export type TestApi = INestApplication<App>;

/** The demo password the tests run with (set in test/setup-env.ts). */
export const demoPassword = (): string => process.env.DEMO_PASSWORD ?? '';

export interface StartOptions {
  /**
   * Routes that exist only in a test, to give it a route with a particular
   * access rule. The global guards apply to them like any real route.
   */
  controllers?: Type[];
  /** Replaces the API's clock, for tests about time. */
  clock?: Clock;
  /**
   * Replaces a provider: a part of the API with a class that fails, or the
   * adapter behind a port with a stand-in. A port is named by its token.
   */
  overrides?: (
    | { provide: Type | string; useClass: Type }
    | { provide: Type | string; useValue: unknown }
  )[];
  /**
   * Configuration for this one API, over what the test run sets: how an
   * API is started as edition 2.0 (test/support/edition-two.ts).
   */
  env?: Record<string, string>;
}

/**
 * How long each API started here waits for an external service: its usual
 * wait, and how many uses of `withShortWait` are shortening it just now.
 */
const waits = new WeakMap<TestApi, { usualMs: number; shortened: number }>();

/**
 * Starts the real application against the test database, configured as
 * main.ts configures it, with one difference: how long it waits for an
 * external service can be changed while it runs.
 */
export async function startApi(options: StartOptions = {}): Promise<TestApi> {
  const builder = Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  });
  if (options.clock) builder.overrideProvider(Clock).useValue(options.clock);
  // The configuration as the API validates it at start-up. Everything in
  // the API reads it with `get`, and reads the waiting time each time it
  // asks a service.
  const env = validateEnv({ ...process.env, ...options.env });
  const wait = { usualMs: env.PROVIDER_TIMEOUT_MS, shortened: 0 };
  builder.overrideProvider(ConfigService).useValue({
    get: (key: keyof EnvironmentVariables) =>
      key !== 'PROVIDER_TIMEOUT_MS'
        ? env[key]
        : wait.shortened > 0
          ? SHORT_WAIT_MS
          : wait.usualMs,
  });
  for (const override of options.overrides ?? []) {
    const replaced = builder.overrideProvider(override.provide);
    if ('useClass' in override) replaced.useClass(override.useClass);
    else replaced.useValue(override.useValue);
  }

  const app = (await builder.compile()).createNestApplication<TestApi>();
  configureApp(app);
  await app.init();
  waits.set(app, wait);
  return app;
}

/**
 * How long a request that is meant to time out is waited for, in
 * milliseconds: two seconds. In some of those requests another service has
 * to answer within the same time (the screening service while the bureau
 * times out, the core before the disbursement does), so it is ten times
 * the fifth of a second that once proved too short on a busy machine. It
 * is still short enough for such a test to be quick.
 */
export const SHORT_WAIT_MS = 2_000;

/**
 * Runs `run` while the API waits only a short time for an external service,
 * and puts the usual waiting time back afterwards, whatever happens and
 * also when two uses overlap. For the one request of a test that is meant
 * to time out: a simulated timeout never answers, so that request ends
 * when the waiting time does.
 *
 * Everything else runs with the usual waiting time (test/setup-env.ts),
 * which is long, so that an answer that comes is not taken for none.
 */
export async function withShortWait<T>(
  app: TestApi,
  run: () => PromiseLike<T>,
): Promise<T> {
  const wait = waits.get(app);
  if (!wait) throw new Error('This API was not started with startApi.');
  wait.shortened += 1;
  try {
    return await run();
  } finally {
    wait.shortened -= 1;
  }
}

/** A clock a test can set. */
export class TestClock extends Clock {
  constructor(private current: Date) {
    super();
  }

  now(): Date {
    return new Date(this.current);
  }

  set(moment: Date): void {
    this.current = moment;
  }
}

/** Signs a seeded user in over HTTP and returns the session. */
export async function signIn(
  app: TestApi,
  username: string,
): Promise<SignInResponse> {
  const response = await request(app.getHttpServer())
    .post('/api/auth/sign-in')
    .send({ username, password: demoPassword() })
    .expect(200);
  return response.body as SignInResponse;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** The seeded users, by the name the specs use. */
export const STAFF = {
  paolo: 'paolo.tan',
  rina: 'rina.aquino',
  ben: 'ben.castro',
  marco: 'marco.bautista',
  ella: 'ella.reyes',
} as const;
export type StaffName = keyof typeof STAFF;

/** Signs every seeded user in once and returns their session tokens. */
export async function signInEveryone(
  app: TestApi,
): Promise<Record<StaffName, string>> {
  const tokens = {} as Record<StaffName, string>;
  for (const [name, username] of Object.entries(STAFF)) {
    tokens[name as StaffName] = (await signIn(app, username)).token;
  }
  return tokens;
}

/**
 * Empties the lending tables and sets every simulated service back to
 * answering normally. The seeded users, applicants and product stay.
 *
 * The history, the decision records, the recommendations, the bookings
 * and the records of a booked loan refuse to be emptied, so their guards
 * are switched off for this one statement and back on, inside one
 * transaction. Only the owner of the tables can do that, and it cannot
 * happen by accident: it is the single deliberate way to empty them, and
 * only the tests use it.
 *
 * The two simulated services of a booking forget what they did too, and
 * number their accounts and releases from 1 again.
 */
export async function clearLendingData(app: TestApi): Promise<void> {
  const guards = [
    ['case_history', 'case_history_cannot_be_emptied'],
    ['decision_records', 'decision_records_cannot_be_emptied'],
    ['recommendations', 'recommendations_cannot_be_emptied'],
    ['bookings', 'bookings_cannot_be_emptied'],
    // Edition 2.0's offers: empty in edition 1.0, and emptied all the same.
    ['offers', 'offers_cannot_be_emptied'],
    ['statement_requests', 'statement_requests_cannot_be_emptied'],
    ['loan_accounts', 'loan_accounts_cannot_be_emptied'],
    ['repayment_instalments', 'repayment_instalments_cannot_be_emptied'],
    ['disbursements', 'disbursements_cannot_be_emptied'],
  ];
  await app.get(DataSource).transaction(async (manager) => {
    for (const [table, guard] of guards) {
      await manager.query(`ALTER TABLE ${table} DISABLE TRIGGER ${guard}`);
    }
    await manager.query(
      `TRUNCATE disbursements, repayment_instalments, loan_accounts, bookings,
         offers, statement_requests, recommendations, decision_records,
         case_history, applications`,
    );
    await manager.query(
      'TRUNCATE simulated_core_accounts, simulated_disbursements RESTART IDENTITY',
    );
    for (const [table, guard] of guards) {
      await manager.query(`ALTER TABLE ${table} ENABLE TRIGGER ${guard}`);
    }
    await manager.query(`UPDATE simulator_settings SET next_call = 'OK'`);
  });
}

/** Sets how a simulated service will answer its next call, over HTTP. */
export async function setNextCall(
  app: TestApi,
  token: string,
  service: 'CREDIT_BUREAU' | 'SCREENING' | 'CORE_BANKING' | 'DISBURSEMENT',
  nextCall: 'OK' | 'OUTAGE' | 'TIMEOUT',
): Promise<void> {
  await request(app.getHttpServer())
    .put(`/api/simulation/${service}`)
    .set(bearer(token))
    .send({ nextCall })
    .expect(200);
}

/** Submits an application over HTTP and returns it. Fails the test if refused. */
export async function submitApplication(
  app: TestApi,
  token: string,
  id: string,
): Promise<ApplicationView> {
  const response = await request(app.getHttpServer())
    .post(`/api/applications/${id}/submit`)
    .set(bearer(token))
    .expect(200);
  return response.body as ApplicationView;
}

/** The seeded applicants, by full name. */
export async function seededApplicants(
  app: TestApi,
  token: string,
): Promise<Record<string, ApplicantView>> {
  const response = await request(app.getHttpServer())
    .get('/api/applicants')
    .set(bearer(token))
    .expect(200);
  return Object.fromEntries(
    (response.body as ApplicantView[]).map((applicant) => [
      applicant.fullName,
      applicant,
    ]),
  );
}

/** Creates an application over HTTP and returns it. Fails the test if refused. */
export async function createApplication(
  app: TestApi,
  token: string,
  body: Record<string, unknown>,
): Promise<ApplicationView> {
  const response = await request(app.getHttpServer())
    .post('/api/applications')
    .set(bearer(token))
    .send(body)
    .expect(201);
  return response.body as ApplicationView;
}

/** Reads an application over HTTP. */
export async function readApplication(
  app: TestApi,
  token: string,
  id: string,
): Promise<ApplicationView> {
  const response = await request(app.getHttpServer())
    .get(`/api/applications/${id}`)
    .set(bearer(token))
    .expect(200);
  return response.body as ApplicationView;
}

/**
 * Starts several pieces of work that all need one lock, so that they truly
 * overlap, and returns what each of them returned.
 *
 * This takes the lock itself, in a transaction of its own, starts the work,
 * waits until each piece is waiting for the lock, and only then lets go. So
 * all of them have arrived before the first can proceed, whatever the
 * machine is doing. Work merely started "at once" can end up running one
 * piece after another, which is a different scenario and sometimes a
 * different, legitimate result.
 *
 * Not every piece waits for this transaction itself. With a row lock, the
 * first to arrive does, and each later one waits for its place in the queue
 * behind an earlier one, so the count follows that chain.
 *
 * If the code under test stops taking the lock, nothing waits: the work
 * simply finishes, and this returns what it did.
 */
export async function whileHolding<T>(
  app: TestApi,
  lock: { sql: string; parameters?: unknown[] },
  work: (() => PromiseLike<T>)[],
): Promise<T[]> {
  const dataSource = app.get(DataSource);
  const holder = dataSource.createQueryRunner();
  await holder.connect();
  await holder.startTransaction();
  try {
    await holder.query(lock.sql, lock.parameters ?? []);
    const [{ pid }] = (await holder.query(
      'SELECT pg_backend_pid() AS pid',
    )) as { pid: number }[];
    const started = Promise.all(work.map((start) => start()));
    let finished = false;
    const finish = () => {
      finished = true;
    };
    void started.then(finish, finish);
    // Until every piece is waiting, or all of it has finished without
    // waiting. The limit is for a fault in the test itself, not for a slow
    // machine.
    for (let waited = 0; !finished; waited += 10) {
      if (waited > 20_000) {
        throw new Error('The work neither waited for the lock nor finished.');
      }
      // Only what is waiting for this lock counts, whatever else the
      // database is doing: what this transaction blocks, and what that
      // blocks in turn.
      const rows = await dataSource.query<{ waiting: number }[]>(
        `WITH RECURSIVE blocked AS (
           SELECT pid FROM pg_stat_activity
           WHERE $1 = ANY (pg_blocking_pids(pid))
           UNION
           SELECT behind.pid
           FROM pg_stat_activity behind
           JOIN blocked ON blocked.pid = ANY (pg_blocking_pids(behind.pid))
         )
         SELECT count(*)::int AS waiting FROM blocked`,
        [pid],
      );
      if (rows[0].waiting >= work.length) break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    await holder.commitTransaction();
    return await started;
  } finally {
    if (holder.isTransactionActive) await holder.rollbackTransaction();
    await holder.release();
  }
}

/**
 * Sends several requests about one application so that they truly overlap,
 * and returns their responses. Every change to an application first locks
 * its row; this holds that row until each request is waiting for it.
 *
 * A check or a retry of a booking asks the services before it locks the
 * row, so by the time it waits here it has asked them: these requests are
 * then in progress together in the fullest sense.
 */
export function sendTogether(
  app: TestApi,
  applicationId: string,
  requests: PromiseLike<request.Response>[],
): Promise<request.Response[]> {
  return whileHolding(
    app,
    {
      sql: 'SELECT id FROM applications WHERE id = $1 FOR UPDATE',
      parameters: [applicationId],
    },
    // Awaiting a request is what sends it.
    requests.map((each) => () => each),
  );
}

/**
 * Makes several calls to a simulated service overlap: holds a lock on the
 * service's own table that every insert into it has to wait for.
 */
export function callTogether<T>(
  app: TestApi,
  table: 'simulated_core_accounts' | 'simulated_disbursements',
  calls: (() => Promise<T>)[],
): Promise<T[]> {
  return whileHolding(
    app,
    { sql: `LOCK TABLE ${table} IN SHARE ROW EXCLUSIVE MODE` },
    calls,
  );
}

// ------------------------------------------------------------------ booking

export type BookingRoute = 'booking' | 'booking/check' | 'booking/retry';

/** A booking act over HTTP: submit, check or retry. Not yet sent. */
export const bookingAct = (
  app: TestApi,
  token: string,
  applicationId: string,
  route: BookingRoute,
  body?: object,
) => {
  const act = request(app.getHttpServer())
    .post(`/api/applications/${applicationId}/${route}`)
    .set(bearer(token));
  return body === undefined ? act : act.send(body);
};

/**
 * Rewrites who a stored booking names, directly in the database.
 *
 * The seeded roles cannot make a supervisor the maker of a booking: only a
 * loan operations user may submit one. A booking's maker cannot be changed
 * either: a trigger refuses it. So the trigger is switched off for this one
 * statement, the single deliberate way to do so, which only the table's
 * owner has. The constraint that a maker does not check stays on, and each
 * rewrite keeps it true.
 */
async function rewriteBooking(
  app: TestApi,
  statement: string,
  parameters: unknown[],
): Promise<void> {
  await app.get(DataSource).transaction(async (manager) => {
    await manager.query(
      'ALTER TABLE bookings DISABLE TRIGGER bookings_are_permanent',
    );
    await manager.query(statement, parameters);
    await manager.query(
      'ALTER TABLE bookings ENABLE TRIGGER bookings_are_permanent',
    );
  });
}

/** Makes a seeded user the recorded maker of a booking that awaits its check. */
export const makeBookingMaker = (
  app: TestApi,
  applicationId: string,
  name: StaffName,
): Promise<void> =>
  rewriteBooking(
    app,
    `UPDATE bookings
     SET made_by_user_id = (SELECT id FROM users WHERE username = $2)
     WHERE application_id = $1`,
    [applicationId, STAFF[name]],
  );

/**
 * Exchanges the recorded maker and checker of a booking that has been
 * checked. They stay two different users, as the database requires.
 */
export const exchangeBookingMakerAndChecker = (
  app: TestApi,
  applicationId: string,
): Promise<void> =>
  rewriteBooking(
    app,
    `UPDATE bookings
     SET made_by_user_id = checked_by_user_id,
         checked_by_user_id = made_by_user_id
     WHERE application_id = $1`,
    [applicationId],
  );

/**
 * A stand-in for the core banking port that a test steers call by call. It
 * makes "one request is still at the core while another finishes" a fixed
 * sequence, not a race.
 *
 * Each call takes the next instruction: HOLD keeps the call waiting until
 * the test lets it go and then hands it to the real simulated core; FAIL
 * fails it at once, as an outage; with no instruction left, a call goes
 * straight to the simulated core.
 */
export class SteeredCoreBanking implements CoreBankingPort {
  /** The simulated core, set once the API has started. */
  real: CoreBankingPort | null = null;
  private plan: ('HOLD' | 'FAIL')[] = [];
  private letGo: (() => void) | null = null;
  private isHolding: (() => void) | null = null;

  /** What the next calls do, in order. */
  next(...instructions: ('HOLD' | 'FAIL')[]): void {
    this.plan.push(...instructions);
  }

  /** Resolves once a call is being kept waiting. */
  holding(): Promise<void> {
    if (this.letGo) return Promise.resolve();
    return new Promise((resolve) => {
      this.isHolding = resolve;
    });
  }

  /** Lets the waiting call go on to the simulated core. */
  release(): void {
    const go = this.letGo;
    this.letGo = null;
    go?.();
  }

  async openLoanAccount(request: OpenLoanAccountRequest): Promise<LoanAccount> {
    if (!this.real) throw new Error('The stand-in has no simulated core yet.');
    const instruction = this.plan.shift();
    if (instruction === 'FAIL') {
      throw new ProviderUnavailableError('steered-core-banking', 'OUTAGE');
    }
    if (instruction === 'HOLD') {
      await new Promise<void>((resolve) => {
        this.letGo = resolve;
        this.isHolding?.();
        this.isHolding = null;
      });
    }
    return this.real.openLoanAccount(request);
  }
}
