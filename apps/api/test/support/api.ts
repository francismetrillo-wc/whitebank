import type { INestApplication, Type } from '@nestjs/common';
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
}

/**
 * Starts the real application against the test database, configured exactly
 * as main.ts configures it.
 */
export async function startApi(options: StartOptions = {}): Promise<TestApi> {
  const builder = Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  });
  if (options.clock) builder.overrideProvider(Clock).useValue(options.clock);
  for (const override of options.overrides ?? []) {
    const replaced = builder.overrideProvider(override.provide);
    if ('useClass' in override) replaced.useClass(override.useClass);
    else replaced.useValue(override.useValue);
  }

  const app = (await builder.compile()).createNestApplication<TestApi>();
  configureApp(app);
  await app.init();
  return app;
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
 * The history, the decision records and the recommendations refuse to be
 * emptied, so their guards are switched off for this one statement and
 * back on, inside one transaction. Only the owner of the tables can do that, and it cannot
 * happen by accident: it is the single deliberate way to empty them, and
 * only the tests use it.
 */
export async function clearLendingData(app: TestApi): Promise<void> {
  const guards = [
    ['case_history', 'case_history_cannot_be_emptied'],
    ['decision_records', 'decision_records_cannot_be_emptied'],
    ['recommendations', 'recommendations_cannot_be_emptied'],
  ];
  await app.get(DataSource).transaction(async (manager) => {
    for (const [table, guard] of guards) {
      await manager.query(`ALTER TABLE ${table} DISABLE TRIGGER ${guard}`);
    }
    await manager.query(
      'TRUNCATE recommendations, decision_records, case_history, applications',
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
  service: 'CREDIT_BUREAU' | 'SCREENING',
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
 * Sends several requests about one application so that they truly overlap,
 * and returns their responses.
 *
 * Every change to an application first locks its row. This holds that row
 * lock itself, sends the requests, waits until each of them is waiting for
 * the row, and only then lets go. So all of them have arrived before the
 * first can proceed, whatever the machine is doing. Requests merely sent
 * "at once" can end up running one after another, which is a different
 * scenario and sometimes a different, legitimate result.
 *
 * If the code under test stops locking the row, nothing waits; this gives
 * up waiting after a few seconds and returns what the requests did.
 */
export async function sendTogether(
  app: TestApi,
  applicationId: string,
  requests: PromiseLike<request.Response>[],
): Promise<request.Response[]> {
  const dataSource = app.get(DataSource);
  const holder = dataSource.createQueryRunner();
  await holder.connect();
  await holder.startTransaction();
  try {
    await holder.query('SELECT id FROM applications WHERE id = $1 FOR UPDATE', [
      applicationId,
    ]);
    const [{ pid }] = (await holder.query(
      'SELECT pg_backend_pid() AS pid',
    )) as { pid: number }[];
    // Awaiting a request is what sends it.
    const sent = Promise.all(requests);
    for (let waited = 0; waited < 5_000; waited += 10) {
      // Only what is waiting for this lock counts, whatever else the
      // database is doing.
      const rows = await dataSource.query<{ waiting: number }[]>(
        `SELECT count(*)::int AS waiting FROM pg_stat_activity
         WHERE $1 = ANY (pg_blocking_pids(pid))`,
        [pid],
      );
      if (rows[0].waiting >= requests.length) break;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    await holder.commitTransaction();
    return await sent;
  } finally {
    if (holder.isTransactionActive) await holder.rollbackTransaction();
    await holder.release();
  }
}
