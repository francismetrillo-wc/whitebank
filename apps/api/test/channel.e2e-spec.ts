import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  ApplicantView,
  ApplicationSummaryView,
  ApplicationView,
} from '../src/applications/application.types';
import type { BorrowerApplicationView } from '../src/channel/borrower-view';
import type { ProblemDetails } from '../src/common/problem-details';
import type { HealthResponse } from '../src/health/health.controller';
import {
  bearer,
  clearLendingData,
  createApplication,
  demoPassword,
  readApplication,
  seededApplicants,
  signInEveryone,
  type StaffName,
  startApi,
  submitApplication,
  type TestApi,
  TestClock,
  whileHolding,
} from './support/api';
import {
  asChannel,
  CHANNEL_KEY,
  joelFromApp,
  listForCustomer,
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
 * An application arrives from the borrower's app (edition 2.0), and edition
 * 1.0 has none of it. HTTP, real PostgreSQL.
 *
 * Specs: openspec/specs/channel-intake,
 * system-editions and case-history.
 */
describe('The channel: an application from the app (HTTP, real PostgreSQL)', () => {
  const now = new Date('2026-12-01T02:00:00.000Z');
  // A decision in edition 2.0 asks the fraud check and the customer profile
  // service, so the real ones run beside the API.
  let outside: OutsideServices;
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  let applicants: Record<string, ApplicantView>;

  const http = (target: TestApi = app) => request(target.getHttpServer());
  const problem = (response: request.Response) =>
    response.body as ProblemDetails;
  const countApplications = async (): Promise<number> => {
    const rows = await database.query<{ count: number }[]>(
      'SELECT count(*)::int AS count FROM applications',
    );
    return rows[0].count;
  };
  const listAsPaolo = async (): Promise<ApplicationSummaryView[]> =>
    (
      await http()
        .get('/api/applications')
        .set(bearer(tokens.paolo))
        .expect(200)
    ).body as ApplicationSummaryView[];
  const open = (id: string, as: StaffName = 'paolo') =>
    readApplication(app, tokens[as], id);
  const received = async (
    key: string,
    body?: Record<string, unknown>,
  ): Promise<BorrowerApplicationView> =>
    (await sendFromApp(app, key, body).expect(201))
      .body as BorrowerApplicationView;
  const draftFor = (name: string, values: Record<string, unknown> = {}) =>
    createApplication(app, tokens.paolo, {
      applicantId: applicants[name].id,
      productCode: 'PL',
      ...values,
    });
  const completeDraftFor = (name: string) =>
    draftFor(name, {
      requestedAmountCentavos: 15_000_000,
      requestedTenorMonths: 24,
      declaredMonthlyIncomeCentavos: applicants[name].monthlyIncomeCentavos,
      monthlyObligationsCentavos: applicants[name].monthlyObligationsCentavos,
      consentCreditBureau: true,
      consentDataProcessing: true,
      consentTerms: true,
    });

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

  // ------------------------------------------------- the channel identity

  describe('the channel identity', () => {
    it('acts when a request carries the channel credential as bearer token', async () => {
      await http()
        .get('/api/channel/customers/CUS-0001/applications')
        .set(asChannel)
        .expect(200);
    });

    it('is refused with 401 when the credential differs in its last character, or is missing', async () => {
      const wrong = `${CHANNEL_KEY.slice(0, -1)}X`;
      const path = '/api/channel/customers/CUS-0001/applications';

      const differing = await http().get(path).set(bearer(wrong)).expect(401);
      const missing = await http().get(path).expect(401);

      expect(problem(differing).type).toBe('/problems/not-signed-in');
      expect(problem(missing).type).toBe('/problems/not-signed-in');
    });

    it('cannot sign in: with the demo password or with the credential it is refused as an unknown username is', async () => {
      const signIn = (username: string, password: string) =>
        http().post('/api/auth/sign-in').send({ username, password });

      const unknown = await signIn('nobody.here', demoPassword()).expect(401);
      const withDemoPassword = await signIn(
        'whitebank.app',
        demoPassword(),
      ).expect(401);
      const withCredential = await signIn('whitebank.app', CHANNEL_KEY).expect(
        401,
      );

      expect(problem(unknown).type).toBe('/problems/invalid-credentials');
      expect(withDemoPassword.body).toEqual(unknown.body);
      expect(withCredential.body).toEqual(unknown.body);
    });

    it('is one user, with the same id, after the system starts a second time', async () => {
      const identity = () =>
        database.query<{ id: string; username: string; full_name: string }[]>(
          `SELECT id, username, full_name FROM users WHERE role = 'CHANNEL_APP'`,
        );
      const before = await identity();
      expect(before).toEqual([
        {
          id: expect.any(String) as string,
          username: 'whitebank.app',
          full_name: 'WhiteBank app (simulated)',
        },
      ]);

      const second = await startEditionTwo();
      try {
        expect(await identity()).toEqual(before);
      } finally {
        await second.close();
      }
    });

    it('has no password: the database refuses to give it one, or to take a staff member’s away', async () => {
      await expect(
        database.query(
          `UPDATE users SET password_hash = 'x' WHERE role = 'CHANNEL_APP'`,
        ),
      ).rejects.toThrow(/users_password_only_for_staff/);
      await expect(
        database.query(
          `UPDATE users SET password_hash = NULL WHERE username = 'paolo.tan'`,
        ),
      ).rejects.toThrow(/users_password_only_for_staff/);
    });
  });

  describe('the channel identity is not staff', () => {
    it('is refused with 403 on every staff route, those open to any staff member included', async () => {
      const application = await draftFor('Maria Santos');
      const calls = [
        http().get('/api/applications'),
        http().get(`/api/applications/${application.id}`),
        http().get('/api/applicants'),
        http().get('/api/products'),
        http().get('/api/simulation'),
        http()
          .put('/api/simulation/CREDIT_BUREAU')
          .send({ nextCall: 'OUTAGE' }),
        http().get('/api/approvals'),
        http().get('/api/bookings'),
        http().post('/api/applications').send({}),
        http().post(`/api/applications/${application.id}/submit`),
      ];

      for (const call of calls) {
        const response = await call.set(asChannel);
        expect([response.status, problem(response).type]).toEqual([
          403,
          '/problems/not-permitted',
        ]);
      }
      // The failure it tried to arm was not armed.
      const settings = await http()
        .get('/api/simulation')
        .set(bearer(tokens.paolo))
        .expect(200);
      expect(
        (settings.body as { nextCall: string }[]).map((one) => one.nextCall),
      ).toEqual(['OK', 'OK', 'OK', 'OK']);
    });

    it.each<StaffName>(['paolo', 'rina', 'marco', 'ella'])(
      'refuses %s with 403 on the channel routes, and creates nothing',
      async (who) => {
        const sent = await http()
          .post('/api/channel/applications')
          .set(bearer(tokens[who]))
          .set('Idempotency-Key', `key-${who}`)
          .send(mariaFromApp());
        const listed = await http()
          .get('/api/channel/customers/CUS-0001/applications')
          .set(bearer(tokens[who]));

        for (const response of [sent, listed]) {
          expect([response.status, problem(response).type]).toEqual([
            403,
            '/problems/not-permitted',
          ]);
        }
        expect(await countApplications()).toBe(0);
      },
    );
  });

  // ------------------------------------------------------------ applicants

  describe('applicants are linked to core customers', () => {
    it('each applicant carries its core customer reference', () => {
      expect(
        Object.fromEntries(
          Object.values(applicants).map((applicant) => [
            applicant.fullName,
            applicant.coreCustomerReference,
          ]),
        ),
      ).toEqual({
        'Maria Santos': 'CUS-0001',
        'Joel Reyes': 'CUS-0002',
        'Ramon Cruz': 'CUS-0003',
        'Nico Villareal': 'CUS-0004',
        'Rafael Gomez': 'CUS-0005',
      });
    });

    it('the database refuses a second applicant for one customer', async () => {
      await expect(
        database.query(
          `UPDATE applicants SET core_customer_reference = 'CUS-0001'
           WHERE reference = 'APL-0002'`,
        ),
      ).rejects.toThrow(/applicants_core_customer_is_unique/);
    });
  });

  // ------------------------------------------------------------- arriving

  describe('an application arrives from the app', () => {
    it('Maria Santos applies: created, submitted by the app with the time and the terms version, and decided', async () => {
      const response = await sendFromApp(app, 'key-maria-1').expect(201);
      const view = response.body as BorrowerApplicationView;

      expect(view.reference).toMatch(/^APP-\d{6}$/);
      // Approved automatically, and offered to her at once.
      expect(view).toMatchObject({
        id: expect.any(String) as string,
        reference: view.reference,
        channel: 'WHITEBANK_APP',
        borrowerStatus: 'OFFER_READY',
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
        submittedAt: now.toISOString(),
      });
      expect(Object.keys(view).sort()).toEqual([
        'borrowerStatus',
        'channel',
        'id',
        'loan',
        'offer',
        'reference',
        'requestedAmountCentavos',
        'requestedTenorMonths',
        'statements',
        'submittedAt',
      ]);

      const opened = await open(view.id);
      expect(opened).toMatchObject({
        reference: view.reference,
        channel: 'WHITEBANK_APP',
        status: 'AUTO_APPROVED',
        applicant: {
          fullName: 'Maria Santos',
          coreCustomerReference: 'CUS-0001',
        },
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
        declaredMonthlyIncomeCentavos: 7_800_000,
        monthlyObligationsCentavos: 1_200_000,
        consentCreditBureau: true,
        consentDataProcessing: true,
        consentTerms: true,
        termsVersion: '3.2',
        createdBy: { fullName: 'WhiteBank app (simulated)' },
        submittedBy: { fullName: 'WhiteBank app (simulated)' },
        submittedAt: now.toISOString(),
        decisionCount: 1,
      });
      expect(opened.decision).toMatchObject({
        policyVersion: 'v2',
        outcome: 'APPROVE',
        score: 742,
      });
    });

    it('Joel Reyes applies and is referred, as he is when a loan officer submits for him', async () => {
      const view = await received('key-joel-1', joelFromApp());

      expect(view.borrowerStatus).toBe('RECEIVED');
      const opened = await open(view.id);
      expect(opened.status).toBe('REFERRED');
      expect(opened.decision?.reasons.map((reason) => reason.code)).toEqual([
        'R-THIN-FILE',
        'R-SCORE-BAND',
      ]);
    });

    it('a decision that cannot run is a server failure, leaves the application submitted, and the same key then finds it', async () => {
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
      let failed: request.Response;
      try {
        failed = await sendFromApp(app, 'key-maria-9');
      } finally {
        await database.query(
          'DROP TRIGGER test_refuse_decision_record ON decision_records',
        );
        await database.query('DROP FUNCTION test_refuse_decision_record');
      }

      // A server failure, not a refusal, as a loan officer's submission is.
      expect(failed.status).toBe(500);
      expect(problem(failed).type).toBe('about:blank');

      const again = await sendFromApp(app, 'key-maria-9').expect(200);
      const view = again.body as BorrowerApplicationView;
      expect(view.borrowerStatus).toBe('RECEIVED');
      expect(await countApplications()).toBe(1);
      expect(await open(view.id)).toMatchObject({
        status: 'SUBMITTED',
        decision: null,
        canRunDecision: true,
      });
    });
  });

  // ------------------------------------------------------- the same rules

  describe('an application from the app meets the same rules', () => {
    const refused = async (
      body: Record<string, unknown>,
      status: number,
      type: string,
    ): Promise<ProblemDetails> => {
      const response = await sendFromApp(app, 'key-refused', body);
      expect([response.status, problem(response).type]).toEqual([status, type]);
      expect(await countApplications()).toBe(0);
      return problem(response);
    };
    const fields = (details: ProblemDetails) =>
      (details.errors ?? []).map((error) => error.field);

    it('an amount above the product’s limit is refused with 422, naming the amount', async () => {
      const details = await refused(
        mariaFromApp({ requestedAmountCentavos: 60_000_000 }),
        422,
        '/problems/outside-product-limits',
      );
      expect(fields(details)).toEqual(['requestedAmountCentavos']);
    });

    it('a tenor outside the limits is refused with 422, naming the tenor', async () => {
      const details = await refused(
        mariaFromApp({ requestedTenorMonths: 48 }),
        422,
        '/problems/outside-product-limits',
      );
      expect(fields(details)).toEqual(['requestedTenorMonths']);
    });

    it('a missing consent is refused with 422, naming that consent', async () => {
      const details = await refused(
        mariaFromApp({ consentCreditBureau: false }),
        422,
        '/problems/application-incomplete',
      );
      expect(fields(details)).toEqual(['consentCreditBureau']);
    });

    it.each([
      ['an amount of 150000.5', { requestedAmountCentavos: 150000.5 }],
      ['a tenor of "24"', { requestedTenorMonths: '24' }],
      ['no declared income', { declaredMonthlyIncomeCentavos: undefined }],
      ['obligations of -1', { monthlyObligationsCentavos: -1 }],
      ['a consent that is not yes or no', { consentTerms: 'yes' }],
      ['no customer', { customerReference: undefined }],
      ['a field the route does not know', { status: 'AUTO_APPROVED' }],
      ['a channel of its own choosing', { channel: 'STAFF_ASSISTED' }],
    ])('%s is refused with 400', async (_name, change) => {
      await refused(mariaFromApp(change), 400, '/problems/validation-failed');
    });

    it('an unknown customer is refused with 422', async () => {
      const details = await refused(
        mariaFromApp({ customerReference: 'CUS-9999' }),
        422,
        '/problems/unknown-applicant',
      );
      expect(fields(details)).toEqual(['customerReference']);
    });
  });

  // ------------------------------------------------- the safe-retry key

  describe('a repeated safe-retry key creates nothing', () => {
    const historyOf = async (id: string) => (await open(id)).history;

    it('a repeat returns the first application: one application, one decision, no new history entry', async () => {
      const first = await received('key-maria-1');
      const entries = await historyOf(first.id);

      const again = await sendFromApp(app, 'key-maria-1').expect(200);

      expect(again.body).toEqual(first);
      expect(await countApplications()).toBe(1);
      expect((await open(first.id)).decisionCount).toBe(1);
      expect(await historyOf(first.id)).toEqual(entries);
    });

    it('a repeat for the same customer with other content still returns the first, as it was made', async () => {
      const first = await received('key-maria-1');

      const again = await sendFromApp(
        app,
        'key-maria-1',
        mariaFromApp({
          requestedAmountCentavos: 5_000_000,
          requestedTenorMonths: 12,
        }),
      ).expect(200);

      expect(again.body).toEqual(first);
      expect(await countApplications()).toBe(1);
    });

    it('a key already used for another customer is refused with 409, and tells nothing of that customer’s application', async () => {
      const marias = await received('key-maria-1');

      const response = await sendFromApp(
        app,
        'key-maria-1',
        joelFromApp(),
      ).expect(409);

      expect(problem(response).type).toBe('/problems/safe-retry-key-reused');
      expect(response.text).not.toContain(marias.reference);
      expect(response.text).not.toContain(marias.id);
      expect(response.text).not.toMatch(/15000000|Maria|CUS-0001/);
      expect(await countApplications()).toBe(1);
      expect(await listForCustomer(app, 'CUS-0002')).toEqual([]);
      // With a key of his own, Joel Reyes's application goes through.
      await sendFromApp(app, 'key-joel-1', joelFromApp()).expect(201);
    });

    it('two customers sending one key at the same moment: one application is made, and the other customer is refused', async () => {
      const responses = await whileHolding(
        app,
        { sql: 'LOCK TABLE applications IN SHARE ROW EXCLUSIVE MODE' },
        [
          () => sendFromApp(app, 'key-shared', mariaFromApp()),
          () => sendFromApp(app, 'key-shared', joelFromApp()),
        ],
      );

      expect(responses.map((response) => response.status).sort()).toEqual([
        201, 409,
      ]);
      expect(await countApplications()).toBe(1);
      const refused = responses.find((response) => response.status === 409)!;
      expect(problem(refused).type).toBe('/problems/safe-retry-key-reused');
    });

    it('four requests with one key at the same moment make one application, with one decision', async () => {
      // Every insert into applications waits for this lock, so all four
      // have looked for the key, found nothing, and are about to insert.
      const responses = await whileHolding(
        app,
        { sql: 'LOCK TABLE applications IN SHARE ROW EXCLUSIVE MODE' },
        Array.from({ length: 4 }, () => () => sendFromApp(app, 'key-maria-2')),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([
        200, 200, 200, 201,
      ]);
      const references = responses.map(
        (response) => (response.body as BorrowerApplicationView).reference,
      );
      expect(new Set(references).size).toBe(1);
      expect(await countApplications()).toBe(1);
      const made = (responses[0].body as BorrowerApplicationView).id;
      expect((await open(made)).decisionCount).toBe(1);
      expect(
        (await historyOf(made)).filter(
          (entry) => entry.action === 'APPLICATION_RECEIVED',
        ),
      ).toHaveLength(1);
    });

    it('another key makes another application', async () => {
      const first = await received('key-maria-1');
      const second = await received('key-maria-3');

      expect(second.reference).not.toBe(first.reference);
      expect(await countApplications()).toBe(2);
    });

    it('a request without a key is refused with 400', async () => {
      const response = await http()
        .post('/api/channel/applications')
        .set(asChannel)
        .send(mariaFromApp())
        .expect(400);

      expect(problem(response).type).toBe('/problems/validation-failed');
      expect(await countApplications()).toBe(0);
    });

    it.each([
      ['of 101 characters', 'k'.repeat(101)],
      ['holding the character "é"', 'key-é'],
    ])('a key %s is refused with 400', async (_name, key) => {
      const response = await sendFromApp(app, key).expect(400);

      expect(problem(response).type).toBe('/problems/validation-failed');
      expect(await countApplications()).toBe(0);
    });

    it('a key of 100 characters, with a space in it, is accepted', async () => {
      await sendFromApp(app, `a key ${'k'.repeat(94)}`).expect(201);
    });

    it('the database refuses a second application with one key', async () => {
      await received('key-maria-1');

      await expect(
        database.query(
          `INSERT INTO applications (
             reference, applicant_id, product_id, status, channel,
             channel_idempotency_key, created_by_user_id, created_at, updated_at
           )
           SELECT 'APP-999999', applicant_id, product_id, 'DRAFT', 'WHITEBANK_APP',
                  channel_idempotency_key, created_by_user_id, created_at, updated_at
           FROM applications`,
        ),
      ).rejects.toThrow(/applications_channel_key_is_unique/);
    });
  });

  // ------------------------------------------------------------ the channel

  describe('every application records its channel', () => {
    it('a loan officer’s application is staff-assisted, in the list and when opened', async () => {
      const draft = await draftFor('Maria Santos');

      expect(draft.channel).toBe('STAFF_ASSISTED');
      expect((await open(draft.id)).channel).toBe('STAFF_ASSISTED');
      expect((await listAsPaolo()).map((one) => one.channel)).toEqual([
        'STAFF_ASSISTED',
      ]);
    });

    it('the list shows both channels', async () => {
      await draftFor('Maria Santos');
      await received('key-joel-1', joelFromApp());

      expect(
        Object.fromEntries(
          (await listAsPaolo()).map((one) => [
            one.applicant.fullName,
            one.channel,
          ]),
        ),
      ).toEqual({
        'Maria Santos': 'STAFF_ASSISTED',
        'Joel Reyes': 'WHITEBANK_APP',
      });
    });

    it('the channel, and the key, cannot be changed', async () => {
      const view = await received('key-maria-1');
      const change = (set: string) =>
        database.query(`UPDATE applications SET ${set} WHERE id = $1`, [
          view.id,
        ]);

      await expect(
        change(`channel = 'STAFF_ASSISTED', channel_idempotency_key = NULL`),
      ).rejects.toThrow(/cannot be changed/);
      await expect(change(`channel_idempotency_key = 'other'`)).rejects.toThrow(
        /cannot be changed/,
      );
      // Anything else about the application can still change.
      await change('updated_at = updated_at');
    });

    it('a loan officer cannot set the channel: the request is refused with 400', async () => {
      const response = await http()
        .post('/api/applications')
        .set(bearer(tokens.paolo))
        .send({
          applicantId: applicants['Maria Santos'].id,
          productCode: 'PL',
          channel: 'WHITEBANK_APP',
        })
        .expect(400);

      expect(problem(response).type).toBe('/problems/validation-failed');
      expect(await countApplications()).toBe(0);
    });

    it('the database refuses a channel it does not know, a key on a staff member’s application, and an app’s without one', async () => {
      const draft = await draftFor('Maria Santos');
      const insertLike = (channel: string, key: string | null) =>
        database.query(
          `INSERT INTO applications (
             reference, applicant_id, product_id, status, channel,
             channel_idempotency_key, created_by_user_id, created_at, updated_at
           )
           SELECT 'APP-999998', applicant_id, product_id, 'DRAFT', $2, $3,
                  created_by_user_id, created_at, updated_at
           FROM applications WHERE id = $1`,
          [draft.id, channel, key],
        );

      await expect(insertLike('BRANCH', null)).rejects.toThrow(
        /applications_channel_is_known/,
      );
      await expect(insertLike('STAFF_ASSISTED', 'a-key')).rejects.toThrow(
        /applications_channel_key_only_for_the_app/,
      );
      await expect(insertLike('WHITEBANK_APP', null)).rejects.toThrow(
        /applications_channel_key_only_for_the_app/,
      );
      await expect(
        insertLike('WHITEBANK_APP', 'k'.repeat(101)),
      ).rejects.toThrow(/applications_channel_key_is_well_formed/);
    });
  });

  // ------------------------------------------------- what the app is told

  describe('what the app is told about a customer’s applications', () => {
    /** Puts a stored application into a status, with what the status needs. */
    const setStatus = (id: string, status: string) =>
      database.query(
        `UPDATE applications SET status = $2,
           approved_amount_centavos = $3, approved_tenor_months = $4,
           approved_monthly_rate_bp = $5, approved_grade = $6
         WHERE id = $1`,
        [
          id,
          status,
          ...([
            'SUBMITTED',
            'REFERRED',
            'RECOMMENDED',
            'ESCALATED',
            'DECLINED',
            'STATEMENTS_REQUESTED',
          ].includes(status)
            ? [null, null, null, null]
            : [15_000_000, 24, 120, 'A']),
        ],
      );

    it('the borrower status follows the application, and the newest comes first', async () => {
      // Each application below is approved automatically and offered as it
      // arrives, and is then put into a status directly. Two are made
      // while the e-signature service is unavailable, so that they have no
      // offer: approved with no offer reads as received.
      const expected: [string, string, 'NO_OFFER'?][] = [
        ['SUBMITTED', 'RECEIVED'],
        ['REFERRED', 'RECEIVED'],
        ['RECOMMENDED', 'RECEIVED'],
        ['ESCALATED', 'RECEIVED'],
        ['STATEMENTS_REQUESTED', 'STATEMENTS_NEEDED'],
        ['AUTO_APPROVED', 'RECEIVED', 'NO_OFFER'],
        ['APPROVED', 'RECEIVED', 'NO_OFFER'],
        ['AUTO_APPROVED', 'OFFER_READY'],
        ['APPROVED', 'OFFER_READY'],
        ['READY_FOR_BOOKING', 'SIGNED'],
        ['BOOKING_PENDING_CHECK', 'SIGNED'],
        ['BOOKING_FAILED', 'SIGNED'],
        ['BOOKED', 'RELEASED'],
        ['DECLINED', 'NOT_APPROVED'],
      ];
      const made: string[] = [];
      for (const [index, [status, , offer]] of expected.entries()) {
        if (offer === 'NO_OFFER') {
          await outside.eSignature.setNextCall('OUTAGE');
        }
        const view = await received(`key-${index}-${status}`);
        await setStatus(view.id, status);
        made.push(view.reference);
      }

      const listed = await listForCustomer(app, 'CUS-0001');

      expect(listed.map((one) => one.reference)).toEqual([...made].reverse());
      expect(listed.map((one) => one.borrowerStatus)).toEqual(
        expected.map(([, borrower]) => borrower).reverse(),
      );
    });

    it('nothing of the decision is told: no score, grade, code, rule, recommendation or staff member’s name', async () => {
      const view = await received('key-joel-1', joelFromApp());
      await http()
        .post(`/api/applications/${view.id}/recommendation`)
        .set(bearer(tokens.paolo))
        .send({
          outcome: 'APPROVE',
          amountCentavos: 10_000_000,
          tenorMonths: 36,
        })
        .expect(200);

      const response = await http()
        .get('/api/channel/customers/CUS-0002/applications')
        .set(asChannel)
        .expect(200);
      const listed = response.body as BorrowerApplicationView[];

      expect(listed).toHaveLength(1);
      expect(Object.keys(listed[0]).sort()).toEqual([
        'borrowerStatus',
        'channel',
        'id',
        'loan',
        'offer',
        'reference',
        'requestedAmountCentavos',
        'requestedTenorMonths',
        'statements',
        'submittedAt',
      ]);
      expect(listed[0].offer).toBeNull();
      // Everything told but the id, which is random and can hold any
      // digits, the score's among them.
      const { id, ...told } = listed[0];
      expect(id).toBe(view.id);
      expect(JSON.stringify(told)).not.toMatch(
        /score|grade|R-THIN-FILE|R-SCORE-BAND|rule|recommend|Paolo|Tan|612/i,
      );
    });

    it('a staff member’s submitted application is listed, and a draft is not', async () => {
      const submitted = await submitApplication(
        app,
        tokens.paolo,
        (await completeDraftFor('Maria Santos')).id,
      );
      await draftFor('Maria Santos');

      const listed = await listForCustomer(app, 'CUS-0001');

      expect(listed).toHaveLength(1);
      // A staff member's application is offered to the borrower too.
      expect(listed[0]).toMatchObject({
        reference: submitted.reference,
        channel: 'STAFF_ASSISTED',
        borrowerStatus: 'OFFER_READY',
      });
    });

    it('another customer’s applications are not listed', async () => {
      await received('key-maria-1');
      const joel = await received('key-joel-1', joelFromApp());

      expect(
        (await listForCustomer(app, 'CUS-0002')).map((one) => one.reference),
      ).toEqual([joel.reference]);
    });

    it('an unknown customer has no list: 404', async () => {
      const response = await http()
        .get('/api/channel/customers/CUS-9999/applications')
        .set(asChannel)
        .expect(404);

      expect(problem(response).type).toBe('/problems/not-found');
    });
  });

  // ------------------------------------------------------------ the history

  describe('an arrival is recorded', () => {
    it('as one entry, by the app under its name and role, followed by the decision', async () => {
      const view = await received('key-maria-1');

      const { history } = await open(view.id);

      expect(history.map((entry) => entry.action)).toEqual([
        'APPLICATION_RECEIVED',
        'DECISION_MADE',
        'OFFER_PREPARED',
      ]);
      expect(history[0]).toMatchObject({
        action: 'APPLICATION_RECEIVED',
        actor: {
          id: expect.any(String) as string,
          name: 'WhiteBank app (simulated)',
          role: 'CHANNEL_APP',
        },
        fromStatus: null,
        toStatus: 'SUBMITTED',
        summary:
          'Received from the WhiteBank app (simulated) on Maria Santos’s behalf: ₱150,000.00 over 24 months, with all three consents, terms version 3.2.'.replace(
            '’',
            "'",
          ),
        occurredAt: now.toISOString(),
      });
      expect(history[1].actor).toMatchObject({ name: 'System', role: null });
    });

    it('an application and its entry are saved together', async () => {
      await database.query(`
        CREATE FUNCTION test_refuse_history() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
          RAISE EXCEPTION 'test fault: history cannot be stored';
        END;
        $$`);
      await database.query(`
        CREATE TRIGGER test_refuse_history
        BEFORE INSERT ON case_history
        FOR EACH ROW EXECUTE FUNCTION test_refuse_history()`);
      try {
        await sendFromApp(app, 'key-maria-1').expect(500);
      } finally {
        await database.query(
          'DROP TRIGGER test_refuse_history ON case_history',
        );
        await database.query('DROP FUNCTION test_refuse_history');
      }

      expect(await countApplications()).toBe(0);
      // Nothing was made, so the key is free: the same request now succeeds.
      await sendFromApp(app, 'key-maria-1').expect(201);
    });
  });

  it('GET /api/health states the edition 2.0', async () => {
    const response = await http().get('/api/health').expect(200);
    expect((response.body as HealthResponse).edition).toBe('2.0');
  });
});

/**
 * Edition 1.0 is the system as it was (ADR-005 R3, R4). The same database,
 * the same code, started without an edition.
 */
describe('Edition 1.0 has none of the channel (HTTP, real PostgreSQL)', () => {
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await startApi({
      clock: new TestClock(new Date('2026-12-01T02:00:00.000Z')),
    });
    database = app.get(DataSource);
    tokens = await signInEveryone(app);
    await clearLendingData(app);
  });

  afterAll(async () => {
    await clearLendingData(app);
    await app.close();
  });

  it('GET /api/health states the edition 1.0 when none is given', async () => {
    const response = await http().get('/api/health').expect(200);
    expect((response.body as HealthResponse).edition).toBe('1.0');
  });

  it('answers every channel route with 404, whoever calls and whatever the request carries', async () => {
    const routes = [
      () =>
        http()
          .post('/api/channel/applications')
          .set('Idempotency-Key', 'key-1')
          .send(mariaFromApp()),
      () => http().post('/api/channel/applications').send({ nonsense: true }),
      () => http().get('/api/channel/customers/CUS-0001/applications'),
    ];
    const callers: (Record<string, string> | null)[] = [
      null,
      asChannel,
      ...(['paolo', 'rina', 'marco', 'ella'] as const).map((who) =>
        bearer(tokens[who]),
      ),
    ];

    for (const route of routes) {
      for (const caller of callers) {
        const response = await (caller ? route().set(caller) : route());
        expect([
          response.status,
          (response.body as ProblemDetails).type,
        ]).toEqual([404, '/problems/not-found']);
      }
    }
    const rows = await database.query<{ count: number }[]>(
      'SELECT count(*)::int AS count FROM applications',
    );
    expect(rows[0].count).toBe(0);
  });

  it('has no channel identity: five users, none of them the app', async () => {
    const rows = await database.query<{ role: string }[]>(
      'SELECT role FROM users',
    );

    expect(rows).toHaveLength(5);
    expect(rows.map((row) => row.role)).not.toContain('CHANNEL_APP');
  });

  it('returns applicants and applications as it always did, and stores every application as staff-assisted', async () => {
    const applicants = await seededApplicants(app, tokens.paolo);
    const maria = applicants['Maria Santos'];
    expect(maria).not.toHaveProperty('coreCustomerReference');

    const draft = await createApplication(app, tokens.paolo, {
      applicantId: maria.id,
      productCode: 'PL',
      requestedAmountCentavos: 15_000_000,
      requestedTenorMonths: 24,
      declaredMonthlyIncomeCentavos: maria.monthlyIncomeCentavos,
      monthlyObligationsCentavos: maria.monthlyObligationsCentavos,
      consentCreditBureau: true,
      consentDataProcessing: true,
      consentTerms: true,
    });
    const submitted: ApplicationView = await submitApplication(
      app,
      tokens.paolo,
      draft.id,
    );

    expect(submitted).not.toHaveProperty('channel');
    expect(submitted.applicant).not.toHaveProperty('coreCustomerReference');
    expect(submitted.status).toBe('AUTO_APPROVED');
    expect(submitted.decision?.policyVersion).toBe('v1');

    // An approval goes straight to booking, as it always did: nothing
    // stands between, and the application carries no offer or checklist.
    const act = async (route: string, who: StaffName) =>
      (
        await http()
          .post(`/api/applications/${draft.id}/${route}`)
          .set(bearer(tokens[who]))
          .expect(200)
      ).body as ApplicationView;
    expect((await act('booking', 'marco')).status).toBe(
      'BOOKING_PENDING_CHECK',
    );
    const booked = await act('booking/check', 'ella');
    expect(booked.status).toBe('BOOKED');
    for (const added of [
      'channel',
      'offer',
      'documents',
      'checklist',
      'canPrepareOffer',
      'offerNotPrepared',
      'statements',
      'statementActions',
    ]) {
      expect(booked).not.toHaveProperty(added);
    }
    expect(booked.history.map((entry) => entry.toStatus)).toEqual([
      'DRAFT',
      'SUBMITTED',
      'AUTO_APPROVED',
      'BOOKING_PENDING_CHECK',
      'BOOKING_PENDING_CHECK',
      'BOOKED',
    ]);

    const stored = await database.query<{ channel: string }[]>(
      'SELECT channel FROM applications WHERE id = $1',
      [draft.id],
    );
    expect(stored).toEqual([{ channel: 'STAFF_ASSISTED' }]);
  });
});
