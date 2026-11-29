import request from 'supertest';
import { DataSource } from 'typeorm';
import type {
  ApplicationView,
  ProductView,
} from '../src/applications/application.types';
import type { SimulatorSettingView } from '../src/simulators/simulator-switches.service';
import {
  bearer,
  bookingAct,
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
} from './support/api';

/**
 * A migration's `down` is code that normally never runs, so it is run here:
 * every migration from the newest back to the decision records is undone,
 * with an application in place, and applied again.
 *
 * Task 1.4 of the change that added the decision records ("`down` followed
 * by `up` leaves a working schema"):
 * openspec/changes/archive/2026-11-28-add-credit-decision/tasks.md
 */
describe('Migrations can be undone and applied again (real PostgreSQL)', () => {
  const DECISION_RECORDS = 'CreateDecisionRecords1795996800000';
  let app: TestApi;
  let database: DataSource;
  let token: string;
  let tokens: Record<StaffName, string>;

  beforeAll(async () => {
    app = await startApi({
      clock: new TestClock(new Date('2026-12-01T02:00:00.000Z')),
    });
    database = app.get(DataSource);
    tokens = await signInEveryone(app);
    token = tokens.paolo;
    await clearLendingData(app);
  });

  afterAll(async () => {
    // Whatever happened above, leave the schema complete for the next file.
    await database.runMigrations();
    await clearLendingData(app);
    await app.close();
  });

  const applied = async (): Promise<string[]> =>
    (
      await database.query<{ name: string }[]>(
        'SELECT name FROM migrations ORDER BY id',
      )
    ).map((row) => row.name);
  const exists = async (table: string): Promise<boolean> =>
    (
      await database.query<{ name: string | null }[]>(
        `SELECT to_regclass($1)::text AS name`,
        [`public.${table}`],
      )
    )[0].name !== null;
  const columns = async (table: string): Promise<string[]> =>
    (
      await database.query<{ column_name: string }[]>(
        `SELECT column_name FROM information_schema.columns WHERE table_name = $1`,
        [table],
      )
    ).map((row) => row.column_name);

  it('gives an application approved before the review existed its approved terms, from its decision', async () => {
    const RECOMMENDATIONS = 'CreateRecommendations1796083200000';
    const maria = (await seededApplicants(app, token))['Maria Santos'];
    const draft = await createApplication(app, token, {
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
    await submitApplication(app, token, draft.id);
    const before = await applied();
    expect(before).toContain(RECOMMENDATIONS);

    // ---- down: back to a schema with decisions and no review
    while ((await applied()).includes(RECOMMENDATIONS)) {
      await database.undoLastMigration();
    }
    expect(await exists('recommendations')).toBe(false);
    expect(await columns('applications')).not.toContain(
      'approved_amount_centavos',
    );
    // The automatic approval stands: it does not depend on the review.
    expect(
      await database.query('SELECT status FROM applications WHERE id = $1', [
        draft.id,
      ]),
    ).toEqual([{ status: 'AUTO_APPROVED' }]);

    // ---- up: the migration has to fill the terms in, or its own
    // constraint would refuse this application and the start-up with it.
    await database.runMigrations();

    expect(await applied()).toEqual(before);
    expect(
      await database.query(
        `SELECT approved_amount_centavos, approved_tenor_months, approved_monthly_rate_bp, approved_grade
         FROM applications WHERE id = $1`,
        [draft.id],
      ),
    ).toEqual([
      {
        approved_amount_centavos: '15000000',
        approved_tenor_months: 24,
        approved_monthly_rate_bp: 120,
        approved_grade: 'A',
      },
    ]);
    expect((await readApplication(app, token, draft.id)).approvedTerms).toEqual(
      {
        amountCentavos: 15_000_000,
        tenorMonths: 24,
        monthlyRateBp: 120,
        grade: 'A',
      },
    );
    await clearLendingData(app);
  });

  it('undoes booking with booked loans in place: each application is approved again, and booking can be done again', async () => {
    const BOOKINGS = 'CreateBookings1796169600000';
    const applicants = await seededApplicants(app, token);
    const complete = (
      name: string,
      amountCentavos: number,
      tenorMonths: number,
    ) =>
      createApplication(app, token, {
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
    const post = async (
      id: string,
      what: string,
      as: StaffName,
      body?: object,
    ): Promise<ApplicationView> => {
      const sending = request(app.getHttpServer())
        .post(`/api/applications/${id}/${what}`)
        .set(bearer(tokens[as]));
      const response = await (body === undefined
        ? sending
        : sending.send(body));
      expect([what, response.status]).toEqual([what, 200]);
      return response.body as ApplicationView;
    };
    const book = async (id: string): Promise<ApplicationView> => {
      await bookingAct(app, tokens.marco, id, 'booking').expect(200);
      return (
        await bookingAct(app, tokens.ella, id, 'booking/check').expect(200)
      ).body as ApplicationView;
    };
    const statusOf = async (id: string) =>
      (
        await database.query<{ status: string }[]>(
          'SELECT status FROM applications WHERE id = $1',
          [id],
        )
      )[0].status;

    // Maria Santos: approved by the policy, then booked.
    const maria = await submitApplication(
      app,
      token,
      (await complete('Maria Santos', 15_000_000, 24)).id,
    );
    // Joel Reyes: referred, recommended, approved by an approver, then booked.
    const joel = await submitApplication(
      app,
      token,
      (await complete('Joel Reyes', 20_000_000, 36)).id,
    );
    await post(joel.id, 'recommendation', 'paolo', {
      outcome: 'APPROVE',
      amountCentavos: 12_000_000,
      tenorMonths: 36,
      reasonCode: 'RV-INCOME-VERIFIED',
      rationale: 'Six months of payslips show a steady income.',
    });
    await post(joel.id, 'approve', 'rina');
    expect((await book(maria.id)).status).toBe('BOOKED');
    expect((await book(joel.id)).status).toBe('BOOKED');
    const before = await applied();
    expect(before).toContain(BOOKINGS);

    // ---- down: back to a schema with the review and no booking
    while ((await applied()).includes(BOOKINGS)) {
      await database.undoLastMigration();
    }

    for (const table of [
      'bookings',
      'loan_accounts',
      'repayment_instalments',
      'disbursements',
      'simulated_core_accounts',
      'simulated_disbursements',
      'simulated_core_account_numbers',
      'simulated_disbursement_numbers',
    ]) {
      expect([table, await exists(table)]).toEqual([table, false]);
    }
    // Each is approved again, the way it was approved, with its terms.
    expect(
      await database.query(
        `SELECT reference, status, approved_amount_centavos, approved_grade
         FROM applications ORDER BY reference`,
      ),
    ).toEqual([
      {
        reference: maria.reference,
        status: 'AUTO_APPROVED',
        approved_amount_centavos: '15000000',
        approved_grade: 'A',
      },
      {
        reference: joel.reference,
        status: 'APPROVED',
        approved_amount_centavos: '12000000',
        approved_grade: 'C',
      },
    ]);
    // The history is kept: that is what happened.
    expect(
      (
        await database.query<{ action: string }[]>(
          'SELECT action FROM case_history WHERE application_id = $1 ORDER BY id',
          [maria.id],
        )
      ).map((row) => row.action),
    ).toEqual([
      'APPLICATION_CREATED',
      'APPLICATION_SUBMITTED',
      'DECISION_MADE',
      'BOOKING_SUBMITTED',
      'BOOKING_CHECKED',
      'LOAN_BOOKED',
    ]);
    // The earlier rules about statuses and services are back in force.
    await expect(
      database.query(
        `UPDATE applications SET status = 'BOOKED' WHERE id = $1`,
        [maria.id],
      ),
    ).rejects.toThrow('applications_status_is_known');
    expect(
      await database.query(
        'SELECT service FROM simulator_settings ORDER BY service',
      ),
    ).toEqual([{ service: 'CREDIT_BUREAU' }, { service: 'SCREENING' }]);
    await expect(
      database.query(
        `INSERT INTO simulator_settings (service) VALUES ('CORE_BANKING')`,
      ),
    ).rejects.toThrow('simulator_settings_service_is_known');

    // ---- up
    await database.runMigrations();

    expect(await applied()).toEqual(before);
    expect([await statusOf(maria.id), await statusOf(joel.id)]).toEqual([
      'AUTO_APPROVED',
      'APPROVED',
    ]);
    // Booking works again, from the start: a new booking, a new account.
    const again = await book(maria.id);
    expect(again.status).toBe('BOOKED');
    expect(again.loanAccount).toMatchObject({
      accountReference: 'LN-000001',
      principalCentavos: 15_000_000,
      interestCentavos: 4_320_000,
    });
    expect(again.loanAccount!.schedule).toHaveLength(24);
    await clearLendingData(app);
  });

  /**
   * Tasks 1.5 of the change that added the borrower's journey: its three
   * migrations run down and up on a database holding edition 1.0 data, and
   * on an empty one.
   */
  it('undoes the statement requests, the receiving accounts, the offers and the channel intake with an edition 1.0 loan booked, and applies them again', async () => {
    const STATEMENTS = 'AddStatementRequests1796515200000';
    const RECEIVING = 'AddReceivingAccounts1796428800000';
    const OFFERS = 'CreateOffers1796342400000';
    const CHANNEL = 'AddChannelIntake1796256000000';
    const maria = (await seededApplicants(app, token))['Maria Santos'];
    const draft = await createApplication(app, token, {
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
    await submitApplication(app, token, draft.id);
    await bookingAct(app, tokens.marco, draft.id, 'booking').expect(200);
    await bookingAct(app, tokens.ella, draft.id, 'booking/check').expect(200);
    const before = await applied();
    expect(before.slice(-4)).toEqual([CHANNEL, OFFERS, RECEIVING, STATEMENTS]);
    const statusCheck = async () =>
      (
        await database.query<{ definition: string }[]>(
          `SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint
           WHERE conname = 'applications_status_is_known'`,
        )
      )[0].definition;
    expect(await statusCheck()).toContain('STATEMENTS_REQUESTED');
    const termsCheck = async () =>
      (
        await database.query<{ definition: string }[]>(
          `SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint
           WHERE conname = 'applications_approved_terms_follow_status'`,
        )
      )[0].definition;
    const termsWithStatements = await termsCheck();
    expect(termsWithStatements).toContain('STATEMENTS_REQUESTED');
    const guard = async () =>
      (
        await database.query<{ prosrc: string }[]>(
          `SELECT prosrc FROM pg_proc WHERE proname = 'guard_booking'`,
        )
      )[0].prosrc;
    const changeAccount = () =>
      database.query(
        `UPDATE bookings SET receiving_account_reference = 'SAV-10004821' WHERE application_id = $1`,
        [draft.id],
      );
    const changeTerms = () =>
      database.query(
        'UPDATE bookings SET amount_centavos = 1 WHERE application_id = $1',
        [draft.id],
      );
    const withReceivingAccounts = await guard();
    expect(withReceivingAccounts).toContain('receiving_account_reference');

    // ---- down, one at a time: the statement requests
    await database.undoLastMigration();
    expect(await exists('statement_requests')).toBe(false);
    expect(await statusCheck()).not.toContain('STATEMENTS_REQUESTED');
    expect(await statusCheck()).toContain('READY_FOR_BOOKING');
    expect(await termsCheck()).not.toContain('STATEMENTS_REQUESTED');
    expect(await termsCheck()).toContain('approved_amount_centavos IS NULL');

    // ---- the receiving accounts
    await database.undoLastMigration();
    for (const table of [
      'bookings',
      'disbursements',
      'simulated_disbursements',
    ]) {
      expect(await columns(table)).not.toContain('receiving_account_reference');
    }
    // The guard is the one the bookings were created with: it knows no
    // receiving account, and still refuses a change to the terms.
    expect(await guard()).not.toContain('receiving_account_reference');
    await expect(changeTerms()).rejects.toThrow(
      /the key, the terms and the maker of a booking cannot be changed/,
    );

    // ---- the offers, then the channel intake
    await database.undoLastMigration();
    expect(await exists('offers')).toBe(false);
    await database.undoLastMigration();
    expect(await columns('applications')).not.toContain('channel');
    expect(await columns('applicants')).not.toContain(
      'core_customer_reference',
    );
    expect(await applied()).toEqual(before.slice(0, -4));
    // The loan of edition 1.0 is as it was.
    expect(
      await database.query(
        `SELECT a.status, count(d.id)::int AS disbursements
         FROM applications a
         LEFT JOIN disbursements d ON d.application_id = a.id
         WHERE a.id = $1 GROUP BY a.status`,
        [draft.id],
      ),
    ).toEqual([{ status: 'BOOKED', disbursements: 1 }]);

    // ---- up
    await database.runMigrations();

    expect(await applied()).toEqual(before);
    expect(await exists('offers')).toBe(true);
    expect(await exists('statement_requests')).toBe(true);
    expect(await statusCheck()).toContain('STATEMENTS_REQUESTED');
    expect(await termsCheck()).toBe(termsWithStatements);
    expect(await guard()).toBe(withReceivingAccounts);
    expect(
      await database.query(
        `SELECT b.receiving_account_reference AS booking,
                d.receiving_account_reference AS release,
                a.channel
         FROM bookings b
         JOIN disbursements d ON d.application_id = b.application_id
         JOIN applications a ON a.id = b.application_id
         WHERE b.application_id = $1`,
        [draft.id],
      ),
    ).toEqual([{ booking: null, release: null, channel: 'STAFF_ASSISTED' }]);
    await expect(changeAccount()).rejects.toThrow(
      /the receiving account of a booking cannot be changed/,
    );
    await expect(changeTerms()).rejects.toThrow(
      /the key, the terms and the maker of a booking cannot be changed/,
    );
    const read = await readApplication(app, tokens.marco, draft.id);
    expect(read.status).toBe('BOOKED');
    expect(read.loanAccount!.schedule).toHaveLength(24);
    await clearLendingData(app);

    // ---- and on a database with nothing in it
    for (let undone = 0; undone < 4; undone += 1) {
      await database.undoLastMigration();
    }
    expect(await applied()).toEqual(before.slice(0, -4));
    await database.runMigrations();
    expect(await applied()).toEqual(before);
  });

  it('undoes the decision records and everything after, keeps the application, and applies it all again', async () => {
    const maria = (await seededApplicants(app, token))['Maria Santos'];
    const draft = await createApplication(app, token, {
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
    const decided = await submitApplication(app, token, draft.id);
    expect(decided.status).toBe('AUTO_APPROVED');
    const before = await applied();
    expect(before).toContain(DECISION_RECORDS);

    // ---- down
    while ((await applied()).includes(DECISION_RECORDS)) {
      await database.undoLastMigration();
    }

    expect(await exists('decision_records')).toBe(false);
    expect(await exists('simulator_settings')).toBe(false);
    expect(await columns('products')).not.toContain(
      'auto_approval_limit_centavos',
    );
    expect(await columns('products')).not.toContain('monthly_rate_bp_by_grade');
    expect(await columns('case_history')).not.toContain('simulated');
    // Without decisions, a decided application is one that is submitted and
    // not yet decided. Its history is kept: that is what happened.
    expect(
      await database.query('SELECT status FROM applications WHERE id = $1', [
        draft.id,
      ]),
    ).toEqual([{ status: 'SUBMITTED' }]);
    expect(
      await database.query(
        'SELECT action FROM case_history WHERE application_id = $1 ORDER BY id',
        [draft.id],
      ),
    ).toEqual([
      { action: 'APPLICATION_CREATED' },
      { action: 'APPLICATION_SUBMITTED' },
      { action: 'DECISION_MADE' },
    ]);
    // The earlier rule about statuses is back in force.
    await expect(
      database.query(
        `UPDATE applications SET status = 'REFERRED' WHERE id = $1`,
        [draft.id],
      ),
    ).rejects.toThrow('applications_status_is_known');

    // ---- up
    await database.runMigrations();

    expect(await applied()).toEqual(before);
    const http = request(app.getHttpServer());
    expect(
      (await http.get('/api/simulation').set(bearer(token)).expect(200))
        .body as SimulatorSettingView[],
    ).toEqual([
      { service: 'CREDIT_BUREAU', nextCall: 'OK' },
      { service: 'SCREENING', nextCall: 'OK' },
      { service: 'CORE_BANKING', nextCall: 'OK' },
      { service: 'DISBURSEMENT', nextCall: 'OK' },
    ]);
    expect(
      (await http.get('/api/products').set(bearer(token)).expect(200))
        .body as ProductView[],
    ).toEqual([
      expect.objectContaining({
        code: 'PL',
        autoApprovalLimitCentavos: 30_000_000,
        monthlyRateBpByGrade: { A: 120, B: 140, C: 160 },
      }),
    ]);

    // The application kept through both steps can be decided again.
    const waiting = await readApplication(app, token, draft.id);
    expect(waiting).toMatchObject({
      status: 'SUBMITTED',
      decision: null,
      decisionCount: 0,
      canRunDecision: true,
    });
    const again = (
      await http
        .post(`/api/applications/${draft.id}/decision`)
        .set(bearer(token))
        .expect(200)
    ).body as ApplicationView;
    expect(again.status).toBe('AUTO_APPROVED');
    expect(again.decision).toMatchObject({ sequence: 1, score: 742 });
  });
});
