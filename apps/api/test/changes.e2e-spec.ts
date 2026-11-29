import type { Envelope } from '@whitebank/contracts';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type { BorrowerApplicationView } from '../src/channel/borrower-view';
import type { ProblemDetails } from '../src/common/problem-details';
import { CHANGE_CHANNEL } from '../src/live/change-channel';
import { CHANGE_FEED_CONNECTION } from '../src/live/change-feed.service';
import {
  bearer,
  clearLendingData,
  createApplication,
  seededApplicants,
  signIn,
  signInEveryone,
  STAFF,
  type StaffName,
  startApi,
  submitApplication,
  type TestApi,
} from './support/api';
import {
  type ChannelListener,
  listenOn,
  openChanges,
  type OpenedStream,
  pause,
} from './support/changes';
import {
  asChannel,
  CHANNEL_KEY,
  joelFromApp,
  mariaFromApp,
  sendFromApp,
  startEditionTwo,
  stopEditionTwo,
} from './support/edition-two';
import {
  type OutsideServices,
  startOutsideServices,
} from './support/outside-services';

/**
 * How a change in lending reaches a staff member's screen without a reload
 * (edition 2.0): every committed change is announced on a database
 * notification channel, in the transaction that makes it, and a stream of
 * server-sent events passes each announcement on to signed-in staff. HTTP,
 * real PostgreSQL, real outside services.
 *
 * Specs: openspec/changes/add-live-console-updates/specs/live-updates.
 * ADR-005 R2 to R4, ADR-002 R1.
 */
describe('Changes: announced when committed, and streamed to staff (HTTP, real PostgreSQL)', () => {
  let outside: OutsideServices;
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  let keys = 0;
  const open: OpenedStream[] = [];
  const listeners: ChannelListener[] = [];

  /** A stream opened for a test, closed when the test is over. */
  const streamFor = async (token: string | null, target: TestApi = app) => {
    const stream = await openChanges(target, token);
    open.push(stream);
    return stream;
  };
  /** A stream that has said it is ready: whatever follows is news. */
  const readyStreamFor = async (who: StaffName) => {
    const stream = await streamFor(tokens[who]);
    await stream.waitFor('ready');
    return stream;
  };
  const listener = async () => {
    const listening = await listenOn(CHANGE_CHANNEL);
    listeners.push(listening);
    return listening;
  };
  const fromApp = async (
    body: Record<string, unknown> = mariaFromApp(),
  ): Promise<BorrowerApplicationView> => {
    keys += 1;
    return (await sendFromApp(app, `key-changes-${keys}`, body).expect(201))
      .body as BorrowerApplicationView;
  };
  /** The connections that listen for changes on this database, now. */
  const feedConnections = async (): Promise<number> =>
    (
      await database.query<{ count: number }[]>(
        `SELECT count(*)::int AS count FROM pg_stat_activity
         WHERE application_name = $1 AND datname = current_database()`,
        [CHANGE_FEED_CONNECTION],
      )
    )[0].count;

  beforeAll(async () => {
    outside = await startOutsideServices();
    app = await startEditionTwo({
      // Long enough that no stream of these tests ends under one.
      env: { ...outside.env, CHANGE_STREAM_MAX_MS: '60000' },
    });
    database = app.get(DataSource);
    tokens = await signInEveryone(app);
  });

  beforeEach(async () => {
    await clearLendingData(app);
    await outside.answerNormally();
  });

  afterEach(async () => {
    for (const stream of open.splice(0)) stream.close();
    for (const listening of listeners.splice(0)) await listening.end();
  });

  afterAll(async () => {
    await stopEditionTwo(app);
    await outside.stop();
  });

  // ------------------------------------------------------ the announcement

  describe('a committed change is announced', () => {
    it('an application from the app is announced, naming the application and nothing else', async () => {
      const listening = await listener();

      const received = await fromApp();

      await listening.waitFor(1);
      // Its arrival, its decision and its offer are three transactions.
      expect(new Set(listening.payloads)).toEqual(new Set([received.id]));
    });

    it('a change that is not committed is not announced: the first of two entries is recorded, the second refused, and both are undone', async () => {
      const offered = await fromApp();
      await outside.eSignature.post<Envelope>(
        `/envelopes/${offered.offer!.agreement.envelopeReference}/signature`,
        { signerReference: 'CUS-0001' },
      );
      const accept = () =>
        request(app.getHttpServer())
          .post(`/api/channel/applications/${offered.id}/offer/acceptance`)
          .set(asChannel);
      const listening = await listener();
      // An acceptance records two entries. The first is let through, so
      // its announcement is made; the second is refused, so the
      // transaction is rolled back with that announcement in it.
      await database.query(`
        CREATE FUNCTION test_refuse_second_entry() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.action = 'CHECKLIST_PASSED' THEN
            RAISE EXCEPTION 'test fault: history entries cannot be stored';
          END IF;
          RETURN NEW;
        END;
        $$`);
      await database.query(`
        CREATE TRIGGER test_refuse_second_entry
        BEFORE INSERT ON case_history
        FOR EACH ROW EXECUTE FUNCTION test_refuse_second_entry()`);
      try {
        await accept().expect(500);
        await pause(500);
      } finally {
        await database.query(
          'DROP TRIGGER test_refuse_second_entry ON case_history',
        );
        await database.query('DROP FUNCTION test_refuse_second_entry');
      }

      expect(listening.payloads).toEqual([]);
      expect(
        await database.query(
          `SELECT count(*)::int AS count FROM case_history
           WHERE application_id = $1 AND action = 'OFFER_ACCEPTED'`,
          [offered.id],
        ),
      ).toEqual([{ count: 0 }]);

      // The listener was listening all along: the acceptance that is
      // committed is announced.
      await accept().expect(200);
      await listening.waitFor(1);
      expect(new Set(listening.payloads)).toEqual(new Set([offered.id]));
    });

    it('nothing is announced in edition 1.0', async () => {
      const one = await startApi();
      try {
        const listening = await listener();
        const applicants = await seededApplicants(one, tokens.paolo);
        const draft = await createApplication(one, tokens.paolo, {
          applicantId: applicants['Maria Santos'].id,
          productCode: 'PL',
          requestedAmountCentavos: 15_000_000,
          requestedTenorMonths: 24,
          declaredMonthlyIncomeCentavos: 7_800_000,
          monthlyObligationsCentavos: 1_200_000,
          consentCreditBureau: true,
          consentDataProcessing: true,
          consentTerms: true,
        });
        const decided = await submitApplication(one, tokens.paolo, draft.id);
        expect(decided.status).toBe('AUTO_APPROVED');
        await pause(500);

        expect(listening.payloads).toEqual([]);
      } finally {
        await one.close();
      }
    });
  });

  // ------------------------------------------------------------ the stream

  describe('a stream of changes for staff', () => {
    it('Marco Bautista is told of an application from the app, within two seconds', async () => {
      const marcos = await readyStreamFor('marco');
      expect(marcos.events.map((one) => one.type)).toEqual(['ready']);

      await fromApp();

      await marcos.waitFor('changed', 1, 2_000);
    });

    it('the event says nothing of what changed: no id, no reference, no name', async () => {
      const paolos = await readyStreamFor('paolo');
      const rinas = await readyStreamFor('rina');

      const referred = await fromApp(joelFromApp());
      expect(referred.borrowerStatus).toBe('RECEIVED');

      for (const stream of [paolos, rinas]) {
        await stream.waitFor('changed');
        for (const sent of stream.events) expect(sent.data).toBe('{}');
        expect(stream.text()).not.toContain(referred.id);
        expect(stream.text()).not.toContain(referred.reference);
        expect(stream.text()).not.toMatch(/Joel|Reyes|CUS-|APL-/);
      }
    });

    it.each<StaffName>(['paolo', 'rina', 'ben', 'marco', 'ella'])(
      '%s may listen: status 200, an event stream, and "ready"',
      async (who) => {
        const stream = await streamFor(tokens[who]);

        expect(stream.status).toBe(200);
        expect(stream.contentType).toContain('text/event-stream');
        await stream.waitFor('ready');
      },
    );

    it('everyone listening is told of the same change', async () => {
      const streams = await Promise.all(
        (['paolo', 'marco', 'ella'] as const).map(readyStreamFor),
      );

      await fromApp();

      await Promise.all(streams.map((stream) => stream.waitFor('changed')));
    });
  });

  // -------------------------------------------------------------- refusals

  describe('the stream is refused like any route', () => {
    it('no session: 401, a problem document, and no stream', async () => {
      const refused = await streamFor(null);

      expect(refused.status).toBe(401);
      expect(refused.contentType).not.toContain('text/event-stream');
      expect((await refused.problem()).type).toBe('/problems/not-signed-in');
    });

    it('the borrower’s app’s identity: 403', async () => {
      const refused = await streamFor(CHANNEL_KEY);

      expect(refused.status).toBe(403);
      expect((await refused.problem()).type).toBe('/problems/not-permitted');
    });

    it('not in edition 1.0: 404 for a signed-in member of staff, and for nobody', async () => {
      const one = await startApi();
      try {
        for (const token of [tokens.marco, null]) {
          const refused = await streamFor(token, one);

          expect(refused.status).toBe(404);
          expect((await refused.problem()).type).toBe('/problems/not-found');
        }
      } finally {
        await one.close();
      }
    });
  });

  // ---------------------------------------------- it ends, and is reopened

  describe('a stream ends and is opened again', () => {
    it('ends by itself after its time, having said "ready"; a session that has ended cannot reopen it', async () => {
      const brief = await startEditionTwo({
        env: { ...outside.env, CHANGE_STREAM_MAX_MS: '300' },
      });
      try {
        const { token } = await signIn(brief, STAFF.marco);
        const started = Date.now();
        const stream = await streamFor(token, brief);

        await stream.ended;

        expect(Date.now() - started).toBeGreaterThanOrEqual(290);
        expect(Date.now() - started).toBeLessThan(3_000);
        expect(stream.events.map((one) => one.type)).toEqual(['ready']);

        // The console opens the next one, and the session is checked again.
        const again = await streamFor(token, brief);
        expect(again.status).toBe(200);
        await again.ended;
        await request(brief.getHttpServer())
          .post('/api/auth/sign-out')
          .set(bearer(token))
          .expect(204);
        const refused = await streamFor(token, brief);
        expect(refused.status).toBe(401);
        expect(
          ((await refused.problem()) as Partial<ProblemDetails>).type,
        ).toBe('/problems/not-signed-in');
      } finally {
        // The lending data and the channel identity are the main API's to
        // clear; this one only closes.
        await brief.close();
      }
    });
  });

  describe('a stream does not keep the API from stopping', () => {
    it('an open stream is ended when the application closes, long before its time is up', async () => {
      const closing = await startEditionTwo({
        env: { ...outside.env, CHANGE_STREAM_MAX_MS: '60000' },
      });
      const { token } = await signIn(closing, STAFF.marco);
      const stream = await streamFor(token, closing);
      await stream.waitFor('ready');
      const started = Date.now();

      await closing.close();
      await stream.ended;

      expect(Date.now() - started).toBeLessThan(5_000);
      expect(stream.events.map((one) => one.type)).toEqual(['ready']);
    });
  });

  // ------------------------------------------------------------ recovering

  describe('the listener recovers', () => {
    it('when the database ends its connection it listens again, tells every stream, and hears the next change', async () => {
      const marcos = await readyStreamFor('marco');

      const ended = await database.query<{ ended: boolean }[]>(
        `SELECT pg_terminate_backend(pid) AS ended FROM pg_stat_activity
         WHERE application_name = $1 AND datname = current_database()`,
        [CHANGE_FEED_CONNECTION],
      );
      expect(ended).toEqual([{ ended: true }]);

      // A change may have been committed while nobody listened: look again.
      await marcos.waitFor('changed', 1, 5_000);
      expect(await feedConnections()).toBe(1);

      await fromApp();
      await marcos.waitFor('changed', 2, 2_000);
    });
  });

  // ------------------------------------------------- one connection, or none

  describe('the listening connection', () => {
    it('is one for an edition 2.0 API, none for an edition 1.0 API, and gone when the API is closed', async () => {
      expect(await feedConnections()).toBe(1);

      const one = await startApi();
      try {
        expect(await feedConnections()).toBe(1);
      } finally {
        await one.close();
      }

      const second = await startEditionTwo({ env: outside.env });
      expect(await feedConnections()).toBe(2);
      await second.close();
      // The server notices a closed connection a moment after the client.
      for (let waited = 0; waited < 20; waited += 1) {
        if ((await feedConnections()) === 1) break;
        await pause(100);
      }
      expect(await feedConnections()).toBe(1);
    });
  });
});
