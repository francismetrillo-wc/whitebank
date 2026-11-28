import { CORE_BANKING_PORT, DISBURSEMENT_PORT } from '@whitebank/contracts';
import { DataSource } from 'typeorm';
import type {
  ApplicantView,
  ApplicationView,
} from '../src/applications/application.types';
import type { HistoryEntryView } from '../src/case-history/case-history.types';
import {
  bearer,
  clearLendingData,
  exchangeBookingMakerAndChecker,
  makeBookingMaker,
  seededApplicants,
  setNextCall,
  signInEveryone,
  type StaffName,
  startApi,
  type TestApi,
  TestClock,
} from './support/api';
import {
  bookingHelpers,
  CoreThatChangesItsAnswer,
  DisbursementThatChangesItsAnswer,
  MISSING,
  simulatedCore,
  simulatedDisbursement,
} from './support/booking';

/**
 * Who may do what about a booking, what each sees, the bookings list, and
 * what the case history records.
 *
 * Specs: openspec/specs/booking/spec.md ("A booking act needs an
 * application that can be booked", "Booking is by role", "Loan operations
 * see applications from approval onwards", "The bookings list", "A booked
 * loan is shown to whoever may open the application", "The application
 * states what the caller may do about booking"),
 * openspec/specs/case-history/spec.md ("Booking acts are recorded"),
 * openspec/specs/loan-applications/spec.md and
 * openspec/specs/credit-decision/spec.md. ADR-002 R4 and R6.
 */
describe('Booking: access, the list and the history (HTTP, real PostgreSQL)', () => {
  // 10:00 on 1 December 2026 in the Philippines.
  const now = new Date('2026-12-01T02:00:00.000Z');
  const clock = new TestClock(now);
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  let applicants: Record<string, ApplicantView>;

  const {
    http,
    act,
    submitBooking,
    check,
    retry,
    open,
    opened,
    bookings,
    listed,
    draft,
    maria,
    joelReferred,
    joelRecommended,
    joelApproved,
    ramon,
    nico,
    pending,
    failed,
    booked,
    statusOf,
    count,
    coreAccounts,
    releases,
    expectNoLoan,
    expectProblem,
  } = bookingHelpers({
    app: () => app,
    tokens: () => tokens,
    applicants: () => applicants,
  });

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

  /** The clock, some minutes after the start of the test. */
  const later = (minutes: number) =>
    clock.set(new Date(now.getTime() + minutes * 60_000));
  const historyOf = async (id: string): Promise<HistoryEntryView[]> =>
    (await opened(id, 'paolo')).history;
  const NOTHING = { actions: [], blocked: null };

  // -------------------------------------------- an act needs an application

  describe('a booking act needs an application that can be booked', () => {
    it('answers an unknown id "not found" and a malformed id "not valid", for each act', async () => {
      for (const response of [
        await submitBooking(MISSING, 'marco'),
        await retry(MISSING, 'marco'),
        await check(MISSING, 'ella'),
      ]) {
        expectProblem(response, 404, '/problems/not-found');
      }
      for (const response of [
        await submitBooking('not-an-id', 'marco'),
        await retry('not-an-id', 'marco'),
        await check('not-an-id', 'ella'),
      ]) {
        const problem = expectProblem(
          response,
          400,
          '/problems/validation-failed',
        );
        expect((problem.errors ?? []).map((error) => error.field)).toEqual([
          'id',
        ]);
      }
    });

    it('refuses a check or a retry that carries anything', async () => {
      const waiting = await pending();

      expectProblem(
        await check(waiting.id, 'ella', { amountCentavos: 20_000_000 }),
        400,
        '/problems/validation-failed',
      );
      expectProblem(
        await retry(waiting.id, 'ella', { note: 'Please try once more.' }),
        400,
        '/problems/validation-failed',
      );

      expect(await statusOf(waiting.id)).toBe('BOOKING_PENDING_CHECK');
      expect(await coreAccounts()).toBe(0);
    });

    it('answers "not found" for an application not yet approved: referred, and then recommended', async () => {
      const referred = await joelReferred();
      const recommended = await joelRecommended();

      for (const application of [referred, recommended]) {
        const entries = await count('case_history', application.id);
        for (const response of [
          await submitBooking(application.id, 'marco'),
          await retry(application.id, 'marco'),
          await check(application.id, 'ella'),
        ]) {
          expectProblem(response, 404, '/problems/not-found');
        }
        expect(await count('case_history', application.id)).toBe(entries);
      }
      expect([
        await statusOf(referred.id),
        await statusOf(recommended.id),
      ]).toEqual(['REFERRED', 'RECOMMENDED']);
      expect(await count('bookings')).toBe(0);
    });

    it('lets the status decide: approved allows the submission only, pending the check only, failed the retry only, booked none', async () => {
      const application = await maria();
      const refused = async (
        ...responses: PromiseLike<{ status: number }>[]
      ) => {
        for (const sending of responses) {
          expectProblem((await sending) as never, 409, '/problems/wrong-state');
        }
      };
      const { id } = application;

      // Approved: the submission only.
      await refused(retry(id, 'marco'), check(id, 'ella'));
      expect((await submitBooking(id, 'marco')).status).toBe(200);

      // Awaiting its check: the check only. Core banking is made unavailable
      // for it, so that the booking fails. Had a refused request asked the
      // core, it would have used the failure up, and the check would book.
      await setNextCall(app, tokens.ella, 'CORE_BANKING', 'OUTAGE');
      await refused(submitBooking(id, 'marco'), retry(id, 'marco'));
      const checked = await check(id, 'ella');
      expect([
        checked.status,
        (checked.body as ApplicationView).status,
      ]).toEqual([200, 'BOOKING_FAILED']);
      // No refused request asked a service: the core holds no account yet.
      expect(await coreAccounts()).toBe(0);

      // Failed: the retry only.
      await refused(submitBooking(id, 'marco'), check(id, 'ella'));
      expect(await coreAccounts()).toBe(0);
      const retried = await retry(id, 'marco');
      expect([
        retried.status,
        (retried.body as ApplicationView).status,
      ]).toEqual([200, 'BOOKED']);
      expect(await coreAccounts()).toBe(1);

      // Booked: none.
      await refused(
        submitBooking(id, 'marco'),
        retry(id, 'marco'),
        check(id, 'ella'),
      );
      expect([await coreAccounts(), await releases()]).toEqual([1, 1]);
    });

    it('refuses the role before the application is looked at: 403 for an id that does not exist, and for one that is not an id', async () => {
      for (const response of [
        await submitBooking(MISSING, 'rina'),
        await submitBooking('not-an-id', 'rina'),
        await submitBooking(MISSING, 'ella'),
        await check(MISSING, 'marco'),
      ]) {
        expectProblem(response, 403, '/problems/not-permitted');
      }
    });

    it('checks the status before the maker: the maker of a failed booking who checks it is told "wrong state"', async () => {
      // Made by Marco Bautista and failed on Ella Reyes's check. The two are
      // then exchanged, so that the recorded maker is Ella Reyes and the
      // constraint that maker and checker differ still holds.
      const failedOne = await failed();
      await exchangeBookingMakerAndChecker(app, failedOne.id);

      expectProblem(
        await check(failedOne.id, 'ella'),
        409,
        '/problems/wrong-state',
      );
    });
  });

  // ------------------------------------------------------------------ roles

  describe('booking is by role', () => {
    it('refuses an approver every booking act and the bookings list', async () => {
      const approved = await joelApproved();

      expectProblem(
        await submitBooking(approved.id, 'rina'),
        403,
        '/problems/not-permitted',
      );
      expect(await count('bookings')).toBe(0);

      const failedOne = await failed('CORE_BANKING', Promise.resolve(approved));
      for (const response of [
        await check(failedOne.id, 'rina'),
        await retry(failedOne.id, 'rina'),
        await bookings('rina'),
        await bookings('ben'),
      ]) {
        expectProblem(response, 403, '/problems/not-permitted');
      }
      expect(await statusOf(failedOne.id)).toBe('BOOKING_FAILED');
    });

    it('refuses a loan officer every booking act and the bookings list', async () => {
      const approved = await maria();

      for (const response of [
        await submitBooking(approved.id, 'paolo'),
        await check(approved.id, 'paolo'),
        await retry(approved.id, 'paolo'),
        await bookings('paolo'),
      ]) {
        expectProblem(response, 403, '/problems/not-permitted');
      }
      expect(await statusOf(approved.id)).toBe('AUTO_APPROVED');
    });

    it('refuses a loan operations user the check, and a supervisor the submission', async () => {
      const approved = await maria();
      const waiting = await pending(joelApproved());

      expectProblem(
        await submitBooking(approved.id, 'ella'),
        403,
        '/problems/not-permitted',
      );
      expectProblem(
        await check(waiting.id, 'marco'),
        403,
        '/problems/not-permitted',
      );

      expect([await statusOf(approved.id), await statusOf(waiting.id)]).toEqual(
        ['AUTO_APPROVED', 'BOOKING_PENDING_CHECK'],
      );
      expect(await coreAccounts()).toBe(0);
    });

    it('asks a caller with no session to sign in, on every booking route', async () => {
      const approved = await maria();
      const base = `/api/applications/${approved.id}`;

      for (const response of [
        await http().post(`${base}/booking`),
        await http().post(`${base}/booking/check`),
        await http().post(`${base}/booking/retry`),
        await http().get('/api/bookings'),
      ]) {
        expectProblem(response, 401, '/problems/not-signed-in');
      }
    });
  });

  // -------------------------------------------------------------- visibility

  describe('loan operations see applications from approval onwards', () => {
    it.each<StaffName>(['marco', 'ella'])(
      'lets %s open an approved application: applicant, decision, approved terms, history',
      async (name) => {
        const approved = await maria();

        const seen = await opened(approved.id, name);

        expect(seen).toMatchObject({
          status: 'AUTO_APPROVED',
          applicant: { fullName: 'Maria Santos' },
          decision: { outcome: 'APPROVE', score: 742, grade: 'A' },
          approvedTerms: {
            amountCentavos: 15_000_000,
            tenorMonths: 24,
            monthlyRateBp: 120,
            grade: 'A',
          },
          booking: null,
          loanAccount: null,
          disbursement: null,
        });
        expect(seen.history.map((entry) => entry.action)).toEqual([
          'APPLICATION_CREATED',
          'APPLICATION_SUBMITTED',
          'DECISION_MADE',
        ]);
      },
    );

    it('shows loan operations the recommendation that was approved, and who approved it', async () => {
      const approved = await joelApproved();

      const seen = await opened(approved.id, 'ella');

      expect(seen.recommendation).toMatchObject({
        outcome: 'APPROVE',
        amountCentavos: 12_000_000,
        tenorMonths: 36,
        recommendedBy: { fullName: 'Paolo Tan' },
        resolution: 'APPROVED',
        resolvedBy: { fullName: 'Rina Aquino' },
      });
      expect(seen.approvedTerms).toEqual({
        amountCentavos: 12_000_000,
        tenorMonths: 36,
        monthlyRateBp: 160,
        grade: 'C',
      });
      // A reviewer's actions are not loan operations'.
      expect(seen.review).toEqual({
        actions: [],
        blocked: null,
        authority: null,
      });
    });

    it('answers loan operations "not found" for what is not approved: a draft, a referral, a recommended case, a decline', async () => {
      const applications = [
        await draft('Maria Santos', 15_000_000, 24),
        await joelReferred(),
        await joelRecommended(),
        await ramon(),
      ];
      const missing = await open(MISSING, 'marco');

      for (const application of applications) {
        for (const name of ['marco', 'ella'] as const) {
          const response = await open(application.id, name);
          expectProblem(response, 404, '/problems/not-found');
          // Exactly as an application that does not exist (ADR-002 R6).
          expect(response.body).toEqual({
            ...(missing.body as object),
            instance: (response.body as { instance: string }).instance,
          });
        }
        expectProblem(
          await submitBooking(application.id, 'marco'),
          404,
          '/problems/not-found',
        );
      }
      expect(await count('bookings')).toBe(0);
    });

    // Spec: credit-decision, "Loan operations see the latest decision with an
    // approved application".
    it('shows loan operations the latest decision with the application, and refuses them its records and its replay', async () => {
      const approved = await maria();

      const seen = await opened(approved.id, 'marco');

      expect(seen.decision).toMatchObject({
        outcome: 'APPROVE',
        score: 742,
        grade: 'A',
      });
      expect(seen.canRunDecision).toBe(false);
      expectProblem(
        await http()
          .get(`/api/applications/${approved.id}/decisions`)
          .set(bearer(tokens.marco)),
        403,
        '/problems/not-permitted',
      );
      expectProblem(
        await http()
          .post(`/api/decisions/${seen.decision!.id}/replay`)
          .set(bearer(tokens.marco)),
        403,
        '/problems/not-permitted',
      );
    });
  });

  describe('a booked loan is shown to whoever may open the application', () => {
    it('shows a loan officer every booked loan, and an approver the one that was recommended; neither is offered an action', async () => {
      const joel = await booked(joelApproved());
      const mariaBooked = await booked();

      for (const application of [joel, mariaBooked]) {
        const seen = await opened(application.id, 'paolo');
        expect(seen.status).toBe('BOOKED');
        expect(seen.loanAccount).toEqual(application.loanAccount);
        expect(seen.disbursement).toEqual(application.disbursement);
        expect(seen.bookingActions).toEqual(NOTHING);
      }
      const forRina = await opened(joel.id, 'rina');
      expect(forRina.status).toBe('BOOKED');
      expect(forRina.loanAccount!.schedule).toHaveLength(36);
      expect(forRina.disbursement).toEqual(joel.disbursement);
      expect(forRina.bookingActions).toEqual(NOTHING);
      // Maria Santos's was never recommended, so it was never an approver's
      // to see.
      expectProblem(
        await open(mariaBooked.id, 'rina'),
        404,
        '/problems/not-found',
      );
    });
  });

  // ---------------------------------------------------------------- the list

  describe('the bookings list', () => {
    it('lists what is approved or further along, the latest change first, with the booking of each', async () => {
      const mariaApproved = await maria();
      await nico();
      later(5);
      const joelPending = await pending(joelApproved());

      for (const name of ['marco', 'ella'] as const) {
        const list = await listed(name);

        expect(list.map((item) => item.id)).toEqual([
          joelPending.id,
          mariaApproved.id,
        ]);
        expect(list[0]).toMatchObject({
          reference: joelPending.reference,
          status: 'BOOKING_PENDING_CHECK',
          applicant: { fullName: 'Joel Reyes' },
          product: { name: 'Personal Loan' },
          approvedTerms: {
            amountCentavos: 12_000_000,
            tenorMonths: 36,
            monthlyRateBp: 160,
          },
          booking: {
            amountCentavos: 12_000_000,
            madeBy: { fullName: 'Marco Bautista' },
            checkedBy: null,
            attempts: 0,
          },
        });
        expect(list[1]).toMatchObject({
          status: 'AUTO_APPROVED',
          applicant: { fullName: 'Maria Santos' },
          approvedTerms: { amountCentavos: 15_000_000, tenorMonths: 24 },
          booking: null,
          updatedAt: now.toISOString(),
        });
      }
    });

    it('moves an application to the top when its check fails: a failed act is a change too', async () => {
      const joelPending = await pending(joelApproved());
      later(5);
      const mariaApproved = await maria();
      expect((await listed('ella')).map((item) => item.id)).toEqual([
        mariaApproved.id,
        joelPending.id,
      ]);

      later(10);
      await setNextCall(app, tokens.ella, 'CORE_BANKING', 'OUTAGE');
      await check(joelPending.id, 'ella').expect(200);

      const list = await listed('ella');
      expect(list.map((item) => [item.id, item.status])).toEqual([
        [joelPending.id, 'BOOKING_FAILED'],
        [mariaApproved.id, 'AUTO_APPROVED'],
      ]);
      expect(list[0].booking!.lastFailure).toMatchObject({
        service: 'CORE_BANKING',
        kind: 'NO_ANSWER',
      });
    });

    it('moves an application to the top when a retry of it fails again', async () => {
      const older = await failed('CORE_BANKING', joelApproved());
      later(5);
      const newer = await failed();
      expect((await listed('marco')).map((item) => item.id)).toEqual([
        newer.id,
        older.id,
      ]);

      later(10);
      await setNextCall(app, tokens.marco, 'CORE_BANKING', 'OUTAGE');
      const retried = (await retry(older.id, 'marco').expect(200))
        .body as ApplicationView;
      expect(retried.status).toBe('BOOKING_FAILED');

      const list = await listed('marco');
      expect(list.map((item) => item.id)).toEqual([older.id, newer.id]);
      expect(list[0].booking!.attempts).toBe(2);
    });

    it('orders two applications changed at the same moment by their reference, the higher first', async () => {
      // The clock does not move between them. The one with the lower
      // reference is created first, so the order the rows were written in is
      // not the order asked for: without the tie-break the list would come
      // back the other way round.
      const first = await maria();
      const second = await maria();

      const list = await listed('marco');

      expect(first.reference < second.reference).toBe(true);
      expect(list.map((item) => [item.reference, item.updatedAt])).toEqual([
        [second.reference, now.toISOString()],
        [first.reference, now.toISOString()],
      ]);
    });

    it('is empty when nothing is approved', async () => {
      await joelReferred();
      await ramon();

      expect(await listed('marco')).toEqual([]);
      expect(await listed('ella')).toEqual([]);
    });

    it('keeps a booked loan on the list', async () => {
      const application = await booked();

      expect(await listed('marco')).toEqual([
        expect.objectContaining({ id: application.id, status: 'BOOKED' }),
      ]);
    });
  });

  // ------------------------------------------------- what the caller may do

  describe('the application states what the caller may do about booking', () => {
    it('offers each loan operations user their act, step by step', async () => {
      const application = await maria();
      const offered = async (name: StaffName) =>
        (await opened(application.id, name)).bookingActions;

      // Approved.
      expect(await offered('marco')).toEqual({
        actions: ['SUBMIT'],
        blocked: null,
      });
      expect(await offered('ella')).toEqual(NOTHING);

      // Awaiting its check. Marco Bautista made it: he is offered nothing,
      // and nothing is said to be blocked, since his role does not check.
      await submitBooking(application.id, 'marco').expect(200);
      expect(await offered('ella')).toEqual({
        actions: ['CHECK'],
        blocked: null,
      });
      expect(await offered('marco')).toEqual(NOTHING);

      // Failed.
      await setNextCall(app, tokens.ella, 'CORE_BANKING', 'OUTAGE');
      await check(application.id, 'ella').expect(200);
      expect(await offered('marco')).toEqual({
        actions: ['RETRY'],
        blocked: null,
      });
      expect(await offered('ella')).toEqual({
        actions: ['RETRY'],
        blocked: null,
      });

      // Booked.
      await retry(application.id, 'marco').expect(200);
      expect(await offered('marco')).toEqual(NOTHING);
      expect(await offered('ella')).toEqual(NOTHING);
    });

    it('tells the maker of a booking that the check is blocked as their own, only while it awaits its check', async () => {
      const waiting = await pending();
      await makeBookingMaker(app, waiting.id, 'ella');
      const failedOne = await failed('CORE_BANKING', joelApproved());
      await exchangeBookingMakerAndChecker(app, failedOne.id);

      expect((await opened(waiting.id, 'ella')).bookingActions).toEqual({
        actions: [],
        blocked: 'OWN_BOOKING',
      });
      expect((await opened(failedOne.id, 'ella')).bookingActions).toEqual({
        actions: ['RETRY'],
        blocked: null,
      });
    });

    it('offers other roles nothing, whatever the status', async () => {
      const approved = await joelApproved();
      expect((await opened(approved.id, 'paolo')).bookingActions).toEqual(
        NOTHING,
      );
      expect((await opened(approved.id, 'rina')).bookingActions).toEqual(
        NOTHING,
      );

      await pending(Promise.resolve(approved));
      expect((await opened(approved.id, 'paolo')).bookingActions).toEqual(
        NOTHING,
      );
      expect((await opened(approved.id, 'rina')).bookingActions).toEqual(
        NOTHING,
      );
    });

    it('states what the system then allows: each offered act succeeds, as the user it was offered to', async () => {
      const application = await maria();

      expect(
        (await opened(application.id, 'marco')).bookingActions.actions,
      ).toEqual(['SUBMIT']);
      await submitBooking(application.id, 'marco').expect(200);
      expect(
        (await opened(application.id, 'ella')).bookingActions.actions,
      ).toEqual(['CHECK']);
      await check(application.id, 'ella').expect(200);
      expect(await statusOf(application.id)).toBe('BOOKED');
    });
  });

  // ------------------------------------------------------------- the history

  describe('booking acts are recorded', () => {
    it('records a booking submitted, as the person’s', async () => {
      const approved = await maria();

      later(3);
      await submitBooking(approved.id, 'marco').expect(200);

      const history = await historyOf(approved.id);
      expect(history.at(-1)).toEqual({
        sequence: expect.any(Number) as number,
        action: 'BOOKING_SUBMITTED',
        actor: {
          id: expect.any(String) as string,
          name: 'Marco Bautista',
          role: 'LOAN_OPS',
        },
        fromStatus: 'AUTO_APPROVED',
        toStatus: 'BOOKING_PENDING_CHECK',
        summary:
          'Submitted for booking: ₱150,000.00 over 24 months at 1.20% a month.',
        changes: [],
        simulated: false,
        occurredAt: new Date(now.getTime() + 3 * 60_000).toISOString(),
      });
    });

    it('records a booking checked as the person’s, and the loan booked as the system’s, marked simulated', async () => {
      const waiting = await pending();
      const before = (await historyOf(waiting.id)).length;

      const application = (await check(waiting.id, 'ella').expect(200))
        .body as ApplicationView;

      const added = (await historyOf(waiting.id)).slice(before);
      expect(added).toHaveLength(2);
      expect(added[0]).toMatchObject({
        action: 'BOOKING_CHECKED',
        actor: { name: 'Ella Reyes', role: 'LOAN_OPS_SUPERVISOR' },
        fromStatus: 'BOOKING_PENDING_CHECK',
        toStatus: 'BOOKING_PENDING_CHECK',
        summary: 'Checked the booking submitted by Marco Bautista.',
        simulated: false,
      });
      // The reference is the account's own.
      const reference = application.loanAccount!.accountReference;
      expect(reference).toBe('LN-000001');
      expect(added[1]).toMatchObject({
        action: 'LOAN_BOOKED',
        actor: { id: null, name: 'System', role: null },
        fromStatus: 'BOOKING_PENDING_CHECK',
        toStatus: 'BOOKED',
        summary: `Booked: loan account ${reference}, 24 instalments, ₱193,200.00 to repay. Disbursed ₱150,000.00.`,
        simulated: true,
      });
    });

    it('records a failed booking as the system’s, marked simulated, after the check', async () => {
      const waiting = await pending();
      const before = (await historyOf(waiting.id)).length;
      await setNextCall(app, tokens.ella, 'CORE_BANKING', 'OUTAGE');

      await check(waiting.id, 'ella').expect(200);

      const added = (await historyOf(waiting.id)).slice(before);
      expect(added.map((entry) => entry.action)).toEqual([
        'BOOKING_CHECKED',
        'BOOKING_FAILED',
      ]);
      expect(added[1]).toMatchObject({
        actor: { id: null, name: 'System', role: null },
        fromStatus: 'BOOKING_PENDING_CHECK',
        toStatus: 'BOOKING_FAILED',
        summary:
          'The booking could not be completed: core banking did not answer. No loan has been recorded. It can be retried safely: the same request is sent again.',
        simulated: true,
      });
    });

    it('records a failure at the disbursement service in its own words', async () => {
      const failedOne = await failed('DISBURSEMENT');

      expect((await historyOf(failedOne.id)).at(-1)).toMatchObject({
        action: 'BOOKING_FAILED',
        summary:
          'The booking could not be completed: the disbursement service did not answer. No loan has been recorded. It can be retried safely: the same request is sent again.',
      });
    });

    it('records a failure because an answer did not agree, without promising that a retry helps', async () => {
      const waiting = await pending();
      const core = new CoreThatChangesItsAnswer((account) => ({
        ...account,
        tenorMonths: 23,
      }));
      const broken = await startApi({
        clock,
        overrides: [{ provide: CORE_BANKING_PORT, useValue: core }],
      });
      core.real = simulatedCore(broken);
      try {
        await check(waiting.id, 'ella', undefined, broken).expect(200);
      } finally {
        await broken.close();
      }

      expect((await historyOf(waiting.id)).at(-1)).toMatchObject({
        action: 'BOOKING_FAILED',
        toStatus: 'BOOKING_FAILED',
        summary:
          "The booking could not be completed: the answer from core banking did not agree with the booking, so no funds were requested. No loan has been recorded. A retry sends the same request again; core banking's answer has to be corrected first.",
        simulated: true,
      });
    });

    it('records a failure because the disbursement service’s answer did not agree', async () => {
      const waiting = await pending();
      const disbursement = new DisbursementThatChangesItsAnswer((receipt) => ({
        ...receipt,
        amountCentavos: 14_999_999,
      }));
      const broken = await startApi({
        clock,
        overrides: [{ provide: DISBURSEMENT_PORT, useValue: disbursement }],
      });
      disbursement.real = simulatedDisbursement(broken);
      try {
        await check(waiting.id, 'ella', undefined, broken).expect(200);
      } finally {
        await broken.close();
      }

      expect((await historyOf(waiting.id)).at(-1)).toMatchObject({
        action: 'BOOKING_FAILED',
        summary:
          "The booking could not be completed: the answer from the disbursement service did not agree with the booking. No loan has been recorded. A retry sends the same request again; the disbursement service's answer has to be corrected first.",
      });
    });

    it('records a retry as the person’s, and the loan it books as the system’s', async () => {
      const failedOne = await failed();
      const before = (await historyOf(failedOne.id)).length;

      await retry(failedOne.id, 'marco').expect(200);

      const added = (await historyOf(failedOne.id)).slice(before);
      expect(added).toHaveLength(2);
      expect(added[0]).toMatchObject({
        action: 'BOOKING_RETRIED',
        actor: { name: 'Marco Bautista', role: 'LOAN_OPS' },
        fromStatus: 'BOOKING_FAILED',
        toStatus: 'BOOKING_FAILED',
        summary: 'Asked for the booking to be tried again.',
        simulated: false,
      });
      expect(added[1]).toMatchObject({
        action: 'LOAN_BOOKED',
        actor: { name: 'System' },
        fromStatus: 'BOOKING_FAILED',
        toStatus: 'BOOKED',
        simulated: true,
      });
    });

    it('records a retry that fails: the request, then the failure, failed before and after', async () => {
      const failedOne = await failed();
      const before = (await historyOf(failedOne.id)).length;
      await setNextCall(app, tokens.ella, 'CORE_BANKING', 'OUTAGE');

      await retry(failedOne.id, 'ella').expect(200);

      const added = (await historyOf(failedOne.id)).slice(before);
      expect(added).toHaveLength(2);
      expect(added[0]).toMatchObject({
        action: 'BOOKING_RETRIED',
        actor: { name: 'Ella Reyes' },
      });
      expect(added[1]).toMatchObject({
        action: 'BOOKING_FAILED',
        actor: { name: 'System' },
        fromStatus: 'BOOKING_FAILED',
        toStatus: 'BOOKING_FAILED',
        simulated: true,
      });
    });

    it('records nothing for a refused booking act', async () => {
      const waiting = await pending();
      const before = await historyOf(waiting.id);

      const refusals = [
        await submitBooking(waiting.id, 'marco'),
        await check(waiting.id, 'marco'),
        await retry(waiting.id, 'ella'),
      ];

      expect(refusals.map((response) => response.status)).toEqual([
        409, 403, 409,
      ]);
      expect(await historyOf(waiting.id)).toEqual(before);
      expect(await statusOf(waiting.id)).toBe('BOOKING_PENDING_CHECK');
    });

    /**
     * Runs a step with a fault in the database itself: history entries
     * cannot be stored. With `action`, only the entry for that action
     * cannot, so that the entries before it in the same transaction can.
     */
    const withHistoryFault = async <T>(
      action: 'BOOKING_SUBMITTED' | 'LOAN_BOOKED' | 'BOOKING_FAILED' | null,
      run: () => Promise<T>,
    ): Promise<T> => {
      await database.query(`
        CREATE FUNCTION test_refuse_history_entry() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
          RAISE EXCEPTION 'test fault: history entries cannot be stored';
        END;
        $$`);
      // From here on the function exists, so whatever follows, it is
      // removed again: a trigger that could not be put in place included.
      try {
        await database.query(`
          CREATE TRIGGER test_refuse_history_entry
          BEFORE INSERT ON case_history
          FOR EACH ROW ${action ? `WHEN (NEW.action = '${action}')` : ''}
          EXECUTE FUNCTION test_refuse_history_entry()`);
        return await run();
      } finally {
        await database.query(
          'DROP TRIGGER IF EXISTS test_refuse_history_entry ON case_history',
        );
        await database.query('DROP FUNCTION test_refuse_history_entry');
      }
    };
    /** Nothing of a check is left in lending: no entry, no check, no result. */
    const expectNothingStored = async (id: string, entries: number) => {
      expect(await statusOf(id)).toBe('BOOKING_PENDING_CHECK');
      expect(await count('case_history', id)).toBe(entries);
      await expectNoLoan(id);
      expect((await opened(id, 'ella')).booking).toMatchObject({
        checkedBy: null,
        checkedAt: null,
        attempts: 0,
        lastFailure: null,
      });
    };

    it.each<[string, 'LOAN_BOOKED' | null]>([
      ['no history entry at all', null],
      // The entry for the check is stored first, in the same transaction, and
      // the loan after it: only when the last entry fails does this show that
      // all of them, and the loan between them, are one piece.
      ['the entry for the loan booked', 'LOAN_BOOKED'],
    ])(
      'saves the loan and its entries together: when %s can be stored nothing is, and the next check books under the account already opened',
      async (_label, action) => {
        const waiting = await pending();
        const entries = await count('case_history', waiting.id);

        const response = await withHistoryFault(action, () =>
          check(waiting.id, 'ella'),
        );

        // The request fails, and nothing of it is stored in lending: not the
        // check, not its entry, not the loan.
        expect(response.status).toBe(500);
        await expectNothingStored(waiting.id, entries);
        // The services did their work: an account exists, the funds went out.
        expect([await coreAccounts(), await releases()]).toEqual([1, 1]);
        const atTheCore = (
          await database.query<{ account_reference: string }[]>(
            'SELECT account_reference FROM simulated_core_accounts',
          )
        )[0].account_reference;

        // With the fault gone, the same check completes it, with the same key.
        const again = (await check(waiting.id, 'ella').expect(200))
          .body as ApplicationView;

        expect(again.status).toBe('BOOKED');
        expect(again.loanAccount!.accountReference).toBe(atTheCore);
        expect([await coreAccounts(), await releases()]).toEqual([1, 1]);
        expect(again.booking!.attempts).toBe(1);
        expect(await count('case_history', waiting.id)).toBe(entries + 2);
      },
    );

    it('saves a submission and its entry together: when the entry cannot be stored, no booking is made and the application stays approved', async () => {
      const approved = await maria();
      const entries = await count('case_history', approved.id);

      const response = await withHistoryFault('BOOKING_SUBMITTED', () =>
        submitBooking(approved.id, 'marco'),
      );

      expect(response.status).toBe(500);
      expect(await statusOf(approved.id)).toBe('AUTO_APPROVED');
      expect([
        await count('bookings', approved.id),
        await count('case_history', approved.id),
      ]).toEqual([0, entries]);

      // Nothing is left in the way: the same submission then goes through.
      expect((await submitBooking(approved.id, 'marco')).status).toBe(200);
      expect(await statusOf(approved.id)).toBe('BOOKING_PENDING_CHECK');
      expect(await count('bookings', approved.id)).toBe(1);
    });

    it('saves a failure and its entries together: when the entry for the failure cannot be stored, neither the check nor the failure is', async () => {
      const waiting = await pending();
      const entries = await count('case_history', waiting.id);
      await setNextCall(app, tokens.ella, 'CORE_BANKING', 'OUTAGE');

      const response = await withHistoryFault('BOOKING_FAILED', () =>
        check(waiting.id, 'ella'),
      );

      expect(response.status).toBe(500);
      await expectNothingStored(waiting.id, entries);
      expect([await coreAccounts(), await releases()]).toEqual([0, 0]);

      // The armed failure was used up by that attempt, so the next check books.
      const again = (await check(waiting.id, 'ella').expect(200))
        .body as ApplicationView;
      expect(again.status).toBe('BOOKED');
      expect(again.booking).toMatchObject({ attempts: 1, lastFailure: null });
    });
  });

  // An act as a route of its own, to keep the helper honest.
  it('takes a booking act by its route', async () => {
    const approved = await maria();

    const response = await act(approved.id, 'booking', 'marco');

    expect(response.status).toBe(200);
  });
});
