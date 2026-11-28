import {
  CORE_BANKING_PORT,
  type CoreBankingPort,
  DISBURSEMENT_PORT,
  type DisbursementReceipt,
  type LoanAccount,
} from '@whitebank/contracts';
import { DataSource } from 'typeorm';
import type {
  ApplicantView,
  ApplicationView,
} from '../src/applications/application.types';
import type { SimulatorSettingView } from '../src/simulators/simulator-switches.service';
import {
  bearer,
  clearLendingData,
  exchangeBookingMakerAndChecker,
  makeBookingMaker,
  seededApplicants,
  sendTogether,
  setNextCall,
  signIn,
  signInEveryone,
  STAFF,
  type StaffName,
  startApi,
  SteeredCoreBanking,
  type TestApi,
  TestClock,
} from './support/api';
import {
  bookingHelpers,
  CoreThatChangesItsAnswer,
  DisbursementThatChangesItsAnswer,
  simulatedCore,
  simulatedDisbursement,
} from './support/booking';

/**
 * Booking an approved application: submitting, checking, what is stored,
 * and that nothing is done twice whatever is repeated or fails.
 *
 * Specs: openspec/specs/booking/spec.md. ADR-001 (money),
 * ADR-002 R2, R3 and R7, ADR-004 (a booking is idempotent end to end).
 * Refusals, roles, visibility, the bookings list and the history entries are
 * in booking-access.e2e-spec.ts.
 */
describe('Booking (HTTP, real PostgreSQL)', () => {
  // 10:00 on 1 December 2026 in the Philippines.
  const now = new Date('2026-12-01T02:00:00.000Z');
  const nextDay = new Date('2026-12-02T02:00:00.000Z');
  const clock = new TestClock(now);
  let app: TestApi;
  let database: DataSource;
  let tokens: Record<StaffName, string>;
  let applicants: Record<string, ApplicantView>;

  const {
    http,
    submitBooking,
    check,
    retry,
    opened,
    maria,
    joelApproved,
    pending,
    failed,
    booked,
    one,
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

  const UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const keyOf = (application: ApplicationView): string =>
    application.booking!.idempotencyKey;
  const settings = async () =>
    (await http().get('/api/simulation').set(bearer(tokens.paolo)).expect(200))
      .body as SimulatorSettingView[];
  /**
   * Runs a step on the next day, as Ella Reyes signed in again: a session
   * lasts eight hours. Signing in removes every session that has expired by
   * then, so afterwards the clock goes back and everyone signs in again.
   */
  const onTheNextDay = async (
    run: (ellaToken: string) => Promise<void>,
  ): Promise<void> => {
    clock.set(nextDay);
    try {
      await run((await signIn(app, STAFF.ella)).token);
    } finally {
      clock.set(now);
      tokens = await signInEveryone(app);
    }
  };
  /** What a check or a retry answers when it is not refused. */
  const answered = async (
    sending: PromiseLike<{ status: number; body: unknown }>,
  ) => {
    const response = await sending;
    expect(response.status).toBe(200);
    return response.body as ApplicationView;
  };
  /**
   * Runs a test against an API whose core banking port, disbursement port,
   * or both, are stand-ins. The stand-ins hand their calls to the simulated
   * services of that API. Sessions are stored, so the same tokens work.
   */
  const withPorts = async (
    ports: {
      core?: CoreThatChangesItsAnswer | SteeredCoreBanking | CoreBankingPort;
      disbursement?: DisbursementThatChangesItsAnswer;
    },
    run: (broken: TestApi) => Promise<void>,
    providerTimeoutMs?: number,
  ) => {
    const broken = await startApi({
      clock,
      providerTimeoutMs,
      overrides: [
        ...(ports.core
          ? [{ provide: CORE_BANKING_PORT, useValue: ports.core }]
          : []),
        ...(ports.disbursement
          ? [{ provide: DISBURSEMENT_PORT, useValue: ports.disbursement }]
          : []),
      ],
    });
    if (ports.core && 'real' in ports.core) {
      ports.core.real = simulatedCore(broken);
    }
    if (ports.disbursement) {
      ports.disbursement.real = simulatedDisbursement(broken);
    }
    try {
      await run(broken);
    } finally {
      await broken.close();
    }
  };

  // -------------------------------------------------------------- submitting

  describe('submitting a booking', () => {
    it('submits an automatic approval for booking: the approved terms, the maker, a key, and nothing else yet', async () => {
      const approved = await maria();
      expect(approved.status).toBe('AUTO_APPROVED');

      const response = await submitBooking(approved.id);

      expect(response.status).toBe(200);
      const application = response.body as ApplicationView;
      expect(application.status).toBe('BOOKING_PENDING_CHECK');
      expect(application.booking).toEqual({
        amountCentavos: 15_000_000,
        tenorMonths: 24,
        monthlyRateBp: 120,
        idempotencyKey: expect.stringMatching(UUID) as string,
        madeBy: {
          id: expect.any(String) as string,
          fullName: 'Marco Bautista',
        },
        madeAt: now.toISOString(),
        checkedBy: null,
        checkedAt: null,
        attempts: 0,
        lastFailure: null,
      });
      expect(application.loanAccount).toBeNull();
      expect(application.disbursement).toBeNull();
      // Submitting asks no service.
      expect([await coreAccounts(), await releases()]).toEqual([0, 0]);
    });

    it('submits an approver’s approval at the terms the approver approved', async () => {
      const approved = await joelApproved();
      expect(approved.status).toBe('APPROVED');

      const application = await pending(Promise.resolve(approved));

      expect(application.booking).toMatchObject({
        amountCentavos: 12_000_000,
        tenorMonths: 36,
        monthlyRateBp: 160,
      });
    });

    it('submits a booking once: a second submission is refused, and the key stays', async () => {
      const application = await pending();

      expectProblem(
        await submitBooking(application.id),
        409,
        '/problems/wrong-state',
      );

      expect(await count('bookings', application.id)).toBe(1);
      expect(keyOf(await opened(application.id, 'marco'))).toBe(
        keyOf(application),
      );
    });

    it('makes one booking when four submissions arrive at the same moment', async () => {
      const application = await maria();

      const responses = await sendTogether(
        app,
        application.id,
        Array.from({ length: 4 }, () => submitBooking(application.id)),
      );

      expect(responses.map((each) => each.status).sort()).toEqual([
        200, 409, 409, 409,
      ]);
      expect(await count('bookings', application.id)).toBe(1);
      expect(await statusOf(application.id)).toBe('BOOKING_PENDING_CHECK');
    });

    it('refuses a submission that carries anything, and a malformed id', async () => {
      const application = await maria();

      expectProblem(
        await submitBooking(application.id, 'marco', {
          amountCentavos: 20_000_000,
        }),
        400,
        '/problems/validation-failed',
      );
      expectProblem(
        await submitBooking('not-an-id'),
        400,
        '/problems/validation-failed',
      );

      expect(await statusOf(application.id)).toBe('AUTO_APPROVED');
      expect(await count('bookings')).toBe(0);
    });
  });

  // ---------------------------------------------------------------- checking

  describe('checking a booking books the loan', () => {
    it('books Maria Santos’s loan: the account, 24 instalments, one disbursement', async () => {
      const waiting = await pending();
      clock.set(new Date('2026-12-01T03:00:00.000Z'));

      const response = await check(waiting.id);

      expect(response.status).toBe(200);
      const application = response.body as ApplicationView;
      expect(application.status).toBe('BOOKED');
      expect(application.booking).toMatchObject({
        checkedBy: { fullName: 'Ella Reyes' },
        checkedAt: '2026-12-01T03:00:00.000Z',
        attempts: 1,
        lastFailure: null,
      });
      expect(application.loanAccount).toMatchObject({
        accountReference: expect.stringMatching(/^LN-\d{6}$/) as string,
        principalCentavos: 15_000_000,
        tenorMonths: 24,
        monthlyRateBp: 120,
        interestCentavos: 4_320_000,
        totalRepayableCentavos: 19_320_000,
        openedOn: '2026-12-01',
        bookedAt: '2026-12-01T03:00:00.000Z',
      });
      expect(application.loanAccount!.schedule).toHaveLength(24);
      expect(application.loanAccount!.schedule[0]).toEqual({
        number: 1,
        dueDate: '2027-01-01',
        principalCentavos: 625_000,
        interestCentavos: 180_000,
        amountCentavos: 805_000,
      });
      expect(application.loanAccount!.schedule[23].dueDate).toBe('2028-12-01');
      expect(application.disbursement).toMatchObject({
        disbursementReference: expect.stringMatching(/^DSB-\d{6}$/) as string,
        amountCentavos: 15_000_000,
        releasedAt: '2026-12-01T03:00:00.000Z',
      });
      expect([
        await count('loan_accounts', waiting.id),
        await count('repayment_instalments', waiting.id),
        await count('disbursements', waiting.id),
      ]).toEqual([1, 24, 1]);
    });

    it('checks only a pending booking: not an approval never submitted, and not a booked loan', async () => {
      const neverSubmitted = await maria();
      const alreadyBooked = await booked(joelApproved());
      const atTheCore = await coreAccounts();

      expectProblem(
        await check(neverSubmitted.id),
        409,
        '/problems/wrong-state',
      );
      expectProblem(
        await check(alreadyBooked.id),
        409,
        '/problems/wrong-state',
      );

      // Nothing was opened at the core by either.
      expect(await coreAccounts()).toBe(atTheCore);
      expect(atTheCore).toBe(1);
      expect(await statusOf(neverSubmitted.id)).toBe('AUTO_APPROVED');
    });

    it('does not ask the disbursement service when the core does not answer', async () => {
      const waiting = await pending();
      await setNextCall(app, tokens.ella, 'CORE_BANKING', 'OUTAGE');
      await setNextCall(app, tokens.ella, 'DISBURSEMENT', 'OUTAGE');

      const application = await answered(check(waiting.id));

      expect(application.status).toBe('BOOKING_FAILED');
      expect(application.booking!.lastFailure).toMatchObject({
        service: 'CORE_BANKING',
        kind: 'NO_ANSWER',
      });
      // The failure armed at the disbursement service is still there: that
      // service was not asked.
      expect(await settings()).toEqual([
        { service: 'CREDIT_BUREAU', nextCall: 'OK' },
        { service: 'SCREENING', nextCall: 'OK' },
        { service: 'CORE_BANKING', nextCall: 'OK' },
        { service: 'DISBURSEMENT', nextCall: 'OUTAGE' },
      ]);
      expect(await releases()).toBe(0);
    });

    it('requests the funds for the account the core returned, with the booking’s key and principal', async () => {
      const application = await booked();

      expect(
        await database.query(
          `SELECT idempotency_key, account_reference, amount_centavos
           FROM simulated_disbursements`,
        ),
      ).toEqual([
        {
          idempotency_key: keyOf(application),
          account_reference: application.loanAccount!.accountReference,
          amount_centavos: '15000000',
        },
      ]);
      expect(await coreAccounts(keyOf(application))).toBe(1);
    });

    it('books just after midnight in the Philippines on the Philippine date', async () => {
      const waiting = await pending();
      // 00:30 on 1 December in the Philippines; still 30 November in UTC.
      clock.set(new Date('2026-11-30T16:30:00.000Z'));

      const application = await answered(check(waiting.id));

      expect(application.loanAccount!.openedOn).toBe('2026-12-01');
      expect(application.loanAccount!.schedule[0].dueDate).toBe('2027-01-01');
    });
  });

  // ------------------------------------------------- what lending stores

  describe('lending stores what the core returned', () => {
    it('stores a loan equal to the core’s own record: totals, dates and every instalment', async () => {
      const application = await booked(joelApproved());
      const account = application.loanAccount!;

      const atTheCore = await one<{
        principal_centavos: string;
        tenor_months: number;
        monthly_rate_bp: number;
        interest_centavos: string;
        total_repayable_centavos: string;
        opened_on: string;
        schedule: {
          number: number;
          dueDate: string;
          principalCentavos: number;
          interestCentavos: number;
          amountCentavos: number;
        }[];
      }>(
        `SELECT principal_centavos, tenor_months, monthly_rate_bp,
                interest_centavos, total_repayable_centavos,
                to_char(opened_on, 'YYYY-MM-DD') AS opened_on, schedule
         FROM simulated_core_accounts WHERE account_reference = $1`,
        [account.accountReference],
      );

      expect({
        principal_centavos: String(account.principalCentavos),
        tenor_months: account.tenorMonths,
        monthly_rate_bp: account.monthlyRateBp,
        interest_centavos: String(account.interestCentavos),
        total_repayable_centavos: String(account.totalRepayableCentavos),
        opened_on: account.openedOn,
        schedule: account.schedule,
      }).toEqual(atTheCore);
      // And what is stored is what the API returned.
      expect(
        await database.query(
          `SELECT i.number, to_char(i.due_date, 'YYYY-MM-DD') AS "dueDate",
                  i.principal_centavos::int AS "principalCentavos",
                  i.interest_centavos::int AS "interestCentavos",
                  i.amount_centavos::int AS "amountCentavos"
           FROM repayment_instalments i
           JOIN loan_accounts a ON a.id = i.loan_account_id
           WHERE a.application_id = $1 ORDER BY i.number`,
          [application.id],
        ),
      ).toEqual(atTheCore.schedule);
    });

    it('labels the loan account and the disbursement, in the response and in the stored records', async () => {
      const application = await booked();

      expect(application.loanAccount!.provider).toEqual({
        provider: 'simulated-core-banking',
        mode: 'simulated',
      });
      expect(application.disbursement!.provider).toEqual({
        provider: 'simulated-disbursement',
        mode: 'simulated',
      });
      expect(
        await database.query(
          `SELECT 'account' AS record, provider, mode FROM loan_accounts WHERE application_id = $1
           UNION ALL
           SELECT 'disbursement', provider, mode FROM disbursements WHERE application_id = $1`,
          [application.id],
        ),
      ).toEqual([
        {
          record: 'account',
          provider: 'simulated-core-banking',
          mode: 'simulated',
        },
        {
          record: 'disbursement',
          provider: 'simulated-disbursement',
          mode: 'simulated',
        },
      ]);
    });
  });

  describe('the records of a booked loan agree', () => {
    it('Joel Reyes’s booked loan agrees with itself: approved terms, account, schedule, disbursement', async () => {
      const application = await booked(joelApproved());
      const account = application.loanAccount!;
      const sum = (values: number[]) =>
        values.reduce((total, value) => total + value, 0);

      expect([
        application.approvedTerms!.amountCentavos,
        account.principalCentavos,
        sum(account.schedule.map((each) => each.principalCentavos)),
        application.disbursement!.amountCentavos,
      ]).toEqual([12_000_000, 12_000_000, 12_000_000, 12_000_000]);
      expect([
        application.approvedTerms!.tenorMonths,
        account.tenorMonths,
      ]).toEqual([36, 36]);
      expect(account.interestCentavos).toBe(6_912_000);
      expect(sum(account.schedule.map((each) => each.amountCentavos))).toBe(
        18_912_000,
      );
      expect(sum(account.schedule.map((each) => each.interestCentavos))).toBe(
        6_912_000,
      );
      expect(
        account.schedule.slice(0, 35).map((each) => each.amountCentavos),
      ).toEqual(Array.from({ length: 35 }, () => 525_333));
      expect(account.schedule[35]).toMatchObject({
        principalCentavos: 333_345,
        interestCentavos: 192_000,
        amountCentavos: 525_345,
      });
      // The rate is the approved one, that of grade C, the grade of its
      // decision record.
      const asOfficer = await opened(application.id, 'paolo');
      expect([
        application.approvedTerms!.monthlyRateBp,
        account.monthlyRateBp,
        asOfficer.decision!.pricing!.monthlyRateBp,
        asOfficer.decision!.grade,
      ]).toEqual([160, 160, 160, 'C']);
      expect(application.status).toBe('BOOKED');
      expect([
        await count('loan_accounts', application.id),
        await count('disbursements', application.id),
      ]).toEqual([1, 1]);
    });

    it('Maria Santos’s booked loan agrees with her decision record: its recommended terms and its price', async () => {
      const application = await booked();

      const decision = (await opened(application.id, 'paolo')).decision!;

      expect(decision.recommendedTerms).toEqual({
        amountCentavos: 15_000_000,
        tenorMonths: 24,
      });
      expect(decision.pricing).toMatchObject({
        grade: 'A',
        monthlyRateBp: 120,
      });
      expect(application.loanAccount).toMatchObject({
        principalCentavos: decision.recommendedTerms!.amountCentavos,
        tenorMonths: decision.recommendedTerms!.tenorMonths,
        monthlyRateBp: decision.pricing!.monthlyRateBp,
      });
    });

    it('stores nothing of a loan before it is booked: not for an approval, a pending booking or a failed one', async () => {
      const approved = await maria();
      const waiting = await pending();
      const failedOne = await failed();

      for (const [application, status] of [
        [approved, 'AUTO_APPROVED'],
        [waiting, 'BOOKING_PENDING_CHECK'],
        [failedOne, 'BOOKING_FAILED'],
      ] as const) {
        const read = await opened(application.id, 'ella');
        expect(read.status).toBe(status);
        expect([read.loanAccount, read.disbursement]).toEqual([null, null]);
        await expectNoLoan(application.id);
      }
    });
  });

  // ------------------------------------------------ answers that disagree

  describe('lending stores only an answer that agrees with the booking', () => {
    it('does not store a schedule that does not add up, and requests no funds', async () => {
      // The principal parts add up to one centavo less than the principal.
      const core = new CoreThatChangesItsAnswer((account) => ({
        ...account,
        schedule: account.schedule.map((instalment) =>
          instalment.number === 1
            ? {
                ...instalment,
                principalCentavos: instalment.principalCentavos - 1,
                amountCentavos: instalment.amountCentavos - 1,
              }
            : instalment,
        ),
      }));
      const waiting = await pending();

      await withPorts({ core }, async (broken) => {
        const application = await answered(
          check(waiting.id, 'ella', undefined, broken),
        );

        expect(application.status).toBe('BOOKING_FAILED');
        expect(application.booking!.lastFailure).toMatchObject({
          service: 'CORE_BANKING',
          kind: 'DISAGREED',
          mode: 'simulated',
        });
        expect([application.loanAccount, application.disbursement]).toEqual([
          null,
          null,
        ]);
      });

      await expectNoLoan(waiting.id);
      // The core opened its account; the disbursement service was not asked.
      expect([await coreAccounts(), await releases()]).toEqual([1, 0]);
    });

    it('does not store an answer for other terms, and requests no funds', async () => {
      const core = new CoreThatChangesItsAnswer((account) => ({
        ...account,
        principalCentavos: 15_000_001,
        totalRepayableCentavos: account.totalRepayableCentavos + 1,
      }));
      const waiting = await pending();

      await withPorts({ core }, async (broken) => {
        const application = await answered(
          check(waiting.id, 'ella', undefined, broken),
        );

        expect(application.status).toBe('BOOKING_FAILED');
        expect(application.booking!.lastFailure).toMatchObject({
          service: 'CORE_BANKING',
          kind: 'DISAGREED',
        });
      });

      await expectNoLoan(waiting.id);
      expect(await releases()).toBe(0);
    });

    it('fails again on a retry while the core keeps giving an answer that does not agree', async () => {
      const core = new CoreThatChangesItsAnswer((account) => ({
        ...account,
        tenorMonths: 23,
      }));
      const waiting = await pending();

      await withPorts({ core }, async (broken) => {
        await answered(check(waiting.id, 'ella', undefined, broken));
        const again = await answered(
          retry(waiting.id, 'marco', undefined, broken),
        );

        expect(again.status).toBe('BOOKING_FAILED');
        expect(again.booking).toMatchObject({
          attempts: 2,
          lastFailure: { service: 'CORE_BANKING', kind: 'DISAGREED' },
        });
      });
      expect([await coreAccounts(), await releases()]).toEqual([1, 0]);
    });

    // An answer that is not well formed at all is an answer that does not
    // agree: the booking fails and says so. It is never an error of the
    // request (ADR-004 R7), and what is stored about it is storable.
    it.each<[string, (account: LoanAccount) => unknown]>([
      [
        'names a mode that does not exist',
        (account) => ({
          ...account,
          provider: { provider: 'somewhere', mode: 'pretend' },
        }),
      ],
      ['is nothing at all', () => undefined],
      ['is not an account', () => 'the account is open'],
      [
        'has a schedule that holds something that is not an instalment',
        (account) => ({
          ...account,
          schedule: [null, ...account.schedule.slice(1)],
        }),
      ],
      [
        'has an opening date in the year 0000',
        (account) => ({ ...account, openedOn: '0000-12-01' }),
      ],
      [
        // PostgreSQL refuses the character NUL in text. The answer is
        // refused before the disbursement service is asked about it.
        'has an account reference that cannot be stored',
        (account) => ({ ...account, accountReference: 'LN-\u0000001' }),
      ],
    ])(
      'fails the booking, and does not fail the request, when the core’s answer %s',
      async (_label, change) => {
        const core = new CoreThatChangesItsAnswer(
          (account) => change(account) as LoanAccount,
        );
        const waiting = await pending();

        await withPorts({ core }, async (broken) => {
          const response = await check(waiting.id, 'ella', undefined, broken);

          expect(response.status).toBe(200);
          const application = response.body as ApplicationView;
          expect(application.status).toBe('BOOKING_FAILED');
          expect(application.booking).toMatchObject({
            checkedBy: { fullName: 'Ella Reyes' },
            attempts: 1,
            lastFailure: {
              service: 'CORE_BANKING',
              kind: 'DISAGREED',
              // The mode stored is one that exists, whatever the answer said.
              mode: 'simulated',
            },
          });
        });

        await expectNoLoan(waiting.id);
        expect(await releases()).toBe(0);
      },
    );

    it.each<[string, (receipt: DisbursementReceipt) => unknown]>([
      [
        'names a mode that does not exist',
        (receipt) => ({
          ...receipt,
          provider: { provider: 'somewhere', mode: 'pretend' },
        }),
      ],
      ['is nothing at all', () => null],
      [
        // Stored unread, each of the next two would be refused by the
        // database while the loan is stored, and the request would fail.
        'has a reference that cannot be stored',
        (receipt) => ({ ...receipt, disbursementReference: 'DSB-\u0000001' }),
      ],
      [
        'names a provider whose name cannot be stored',
        (receipt) => ({
          ...receipt,
          provider: { provider: 'some\u0000where', mode: 'simulated' },
        }),
      ],
      [
        // Date.parse reads this as a day in 2001; it is not a time.
        'has words where its time belongs',
        (receipt) => ({ ...receipt, releasedAt: 'foo 1' }),
      ],
    ])(
      'fails the booking, and does not fail the request, when the disbursement service’s answer %s',
      async (_label, change) => {
        const disbursement = new DisbursementThatChangesItsAnswer(
          (receipt) => change(receipt) as DisbursementReceipt,
        );
        const waiting = await pending();

        await withPorts({ disbursement }, async (broken) => {
          const response = await check(waiting.id, 'ella', undefined, broken);

          expect(response.status).toBe(200);
          const application = response.body as ApplicationView;
          expect(application.status).toBe('BOOKING_FAILED');
          expect(application.booking!.lastFailure).toMatchObject({
            service: 'DISBURSEMENT',
            kind: 'DISAGREED',
            mode: 'simulated',
          });
        });

        await expectNoLoan(waiting.id);
      },
    );

    it('books a loan whose release time is written with +00:00 and finer than a millisecond, and keeps it to the millisecond', async () => {
      // UTC in its other notation, with microseconds: an instant all the
      // same. Lending keeps milliseconds, and drops the rest.
      const disbursement = new DisbursementThatChangesItsAnswer((receipt) => ({
        ...receipt,
        releasedAt: '2026-12-01T02:00:00.123456+00:00',
      }));
      const waiting = await pending();

      await withPorts({ disbursement }, async (broken) => {
        const application = await answered(
          check(waiting.id, 'ella', undefined, broken),
        );

        expect(application.status).toBe('BOOKED');
        expect(application.disbursement).toMatchObject({
          releasedAt: '2026-12-01T02:00:00.123Z',
        });
      });
    });

    it.each<[string, { amountCentavos?: number; accountReference?: string }]>([
      ['another amount', { amountCentavos: 14_999_999 }],
      ['another account', { accountReference: 'LN-999999' }],
    ])(
      'does not store a disbursement answer for %s',
      async (_label, change) => {
        const disbursement = new DisbursementThatChangesItsAnswer(
          (receipt) => ({
            ...receipt,
            ...change,
          }),
        );
        const waiting = await pending();

        await withPorts({ disbursement }, async (broken) => {
          const application = await answered(
            check(waiting.id, 'ella', undefined, broken),
          );

          expect(application.status).toBe('BOOKING_FAILED');
          expect(application.booking!.lastFailure).toMatchObject({
            service: 'DISBURSEMENT',
            kind: 'DISAGREED',
            mode: 'simulated',
          });
          expect([application.loanAccount, application.disbursement]).toEqual([
            null,
            null,
          ]);
        });

        await expectNoLoan(waiting.id);
        expect(await coreAccounts()).toBe(1);
      },
    );
  });

  // ------------------------------------------------------------ maker-checker

  describe('nobody checks their own booking', () => {
    it('refuses the maker of a booking the check, before any service is asked', async () => {
      const waiting = await pending();
      // Only a loan operations user may submit, so the supervisor is made
      // the recorded maker directly. The rule compares user ids, not roles.
      await makeBookingMaker(app, waiting.id, 'ella');
      const entries = await count('case_history', waiting.id);

      expectProblem(
        await check(waiting.id, 'ella'),
        403,
        '/problems/maker-checker',
      );

      expect(await statusOf(waiting.id)).toBe('BOOKING_PENDING_CHECK');
      expect(await count('case_history', waiting.id)).toBe(entries);
      expect([await coreAccounts(), await releases()]).toEqual([0, 0]);
      expect(
        await one(
          'SELECT checked_by_user_id, attempts FROM bookings WHERE application_id = $1',
          [waiting.id],
        ),
      ).toEqual({ checked_by_user_id: null, attempts: 0 });
    });

    it('lets a booking made by one user be checked by another', async () => {
      const application = await booked();

      expect(application.status).toBe('BOOKED');
      expect(application.booking).toMatchObject({
        madeBy: { fullName: 'Marco Bautista' },
        checkedBy: { fullName: 'Ella Reyes' },
      });
      expect(application.booking!.madeBy.id).not.toBe(
        application.booking!.checkedBy!.id,
      );
    });

    it('is backed by the database: a booking cannot name its maker as its checker', async () => {
      const waiting = await pending();

      // The checker, its time and the attempt are written together, so that
      // the maker's rule is the only one this row breaks.
      await expect(
        database.query(
          `UPDATE bookings
           SET checked_by_user_id = made_by_user_id, checked_at = now(), attempts = 1
           WHERE application_id = $1`,
          [waiting.id],
        ),
      ).rejects.toThrow('bookings_maker_does_not_check');
    });
  });

  // --------------------------------------------------------- failing safely

  describe('a booking that cannot be completed fails safely', () => {
    it('fails when the core is unavailable: the check stands, and nothing was opened or released', async () => {
      const waiting = await pending();
      await setNextCall(app, tokens.ella, 'CORE_BANKING', 'OUTAGE');
      clock.set(new Date('2026-12-01T03:00:00.000Z'));

      const response = await check(waiting.id);

      expect(response.status).toBe(200);
      const application = response.body as ApplicationView;
      expect(application.status).toBe('BOOKING_FAILED');
      expect(application.booking).toMatchObject({
        checkedBy: { fullName: 'Ella Reyes' },
        checkedAt: '2026-12-01T03:00:00.000Z',
        attempts: 1,
        lastFailure: {
          service: 'CORE_BANKING',
          kind: 'NO_ANSWER',
          mode: 'simulated',
          at: '2026-12-01T03:00:00.000Z',
        },
      });
      await expectNoLoan(waiting.id);
      expect([await coreAccounts(), await releases()]).toEqual([0, 0]);
    });

    it('fails when the disbursement service is unavailable: the core holds the account, lending holds no loan', async () => {
      const waiting = await pending();
      await setNextCall(app, tokens.ella, 'DISBURSEMENT', 'OUTAGE');

      const application = await answered(check(waiting.id));

      expect(application.status).toBe('BOOKING_FAILED');
      expect(application.booking!.lastFailure).toMatchObject({
        service: 'DISBURSEMENT',
        kind: 'NO_ANSWER',
      });
      expect(await coreAccounts(keyOf(waiting))).toBe(1);
      await expectNoLoan(waiting.id);
      expect(await releases()).toBe(0);
    });

    it('fails safely when a service raises an error it should never raise: answered with the application', async () => {
      const waiting = await pending();
      const core: CoreBankingPort = {
        openLoanAccount: () =>
          Promise.reject(new TypeError('something the adapter never expected')),
      };

      await withPorts({ core }, async (broken) => {
        const response = await check(waiting.id, 'ella', undefined, broken);

        expect(response.status).toBe(200);
        const application = response.body as ApplicationView;
        expect(application.status).toBe('BOOKING_FAILED');
        expect(application.booking!.lastFailure).toMatchObject({
          service: 'CORE_BANKING',
          kind: 'NO_ANSWER',
        });
      });
    });

    it('keeps the check when a service fails: who checked, and when', async () => {
      clock.set(new Date('2026-12-01T03:00:00.000Z'));
      const failedOne = await failed();

      clock.set(new Date('2026-12-01T05:00:00.000Z'));
      const read = await opened(failedOne.id, 'marco');

      expect(read.booking).toMatchObject({
        checkedBy: { fullName: 'Ella Reyes' },
        checkedAt: '2026-12-01T03:00:00.000Z',
      });
    });

    it('labels a failure, in the response and in the stored booking', async () => {
      const failedOne = await failed();

      expect(failedOne.booking!.lastFailure).toEqual({
        service: 'CORE_BANKING',
        kind: 'NO_ANSWER',
        mode: 'simulated',
        at: now.toISOString(),
      });
      expect(
        await one(
          `SELECT last_failure_service, last_failure_kind, last_failure_mode
           FROM bookings WHERE application_id = $1`,
          [failedOne.id],
        ),
      ).toEqual({
        last_failure_service: 'CORE_BANKING',
        last_failure_kind: 'NO_ANSWER',
        last_failure_mode: 'simulated',
      });
    });
  });

  // ------------------------------------------------------------------ retry

  describe('a failed booking is retried with the same key', () => {
    it('books the loan on a retry after an outage, and keeps the failure as the latest one', async () => {
      clock.set(new Date('2026-12-01T03:00:00.000Z'));
      const failedOne = await failed();
      clock.set(new Date('2026-12-01T04:00:00.000Z'));

      const response = await retry(failedOne.id);

      expect(response.status).toBe(200);
      const application = response.body as ApplicationView;
      expect(application.status).toBe('BOOKED');
      expect(application.booking).toMatchObject({
        attempts: 2,
        idempotencyKey: keyOf(failedOne),
        lastFailure: {
          service: 'CORE_BANKING',
          kind: 'NO_ANSWER',
          at: '2026-12-01T03:00:00.000Z',
        },
      });
      expect(application.loanAccount!.schedule).toHaveLength(24);
      expect([
        await count('loan_accounts', failedOne.id),
        await count('repayment_instalments', failedOne.id),
        await count('disbursements', failedOne.id),
      ]).toEqual([1, 24, 1]);
    });

    it('survives a core that timed out after opening the account: the retry returns that account, and releases once', async () => {
      const waiting = await pending();
      await setNextCall(app, tokens.ella, 'CORE_BANKING', 'TIMEOUT');

      const afterCheck = await answered(check(waiting.id));

      expect(afterCheck.status).toBe('BOOKING_FAILED');
      expect(afterCheck.booking!.lastFailure).toMatchObject({
        service: 'CORE_BANKING',
        kind: 'NO_ANSWER',
      });
      await expectNoLoan(waiting.id);
      // The core did the work and lost the answer.
      const opened = await one<{ account_reference: string }>(
        'SELECT account_reference FROM simulated_core_accounts WHERE idempotency_key = $1',
        [keyOf(waiting)],
      );
      expect(opened.account_reference).toMatch(/^LN-\d{6}$/);
      expect(await releases()).toBe(0);

      const afterRetry = await answered(retry(waiting.id));

      expect(afterRetry.status).toBe('BOOKED');
      expect(afterRetry.loanAccount!.accountReference).toBe(
        opened.account_reference,
      );
      expect([await coreAccounts(), await releases()]).toEqual([1, 1]);
    });

    it('survives a disbursement that timed out after releasing the funds: the retry stores that release, and nothing is released twice', async () => {
      const waiting = await pending();
      await setNextCall(app, tokens.ella, 'DISBURSEMENT', 'TIMEOUT');
      clock.set(new Date('2026-12-01T03:00:00.000Z'));

      const afterCheck = await answered(check(waiting.id));

      expect(afterCheck.status).toBe('BOOKING_FAILED');
      expect(afterCheck.booking!.lastFailure).toMatchObject({
        service: 'DISBURSEMENT',
        kind: 'NO_ANSWER',
      });
      const released = await one<{ disbursement_reference: string }>(
        'SELECT disbursement_reference FROM simulated_disbursements WHERE idempotency_key = $1',
        [keyOf(waiting)],
      );
      expect(await releases()).toBe(1);
      await expectNoLoan(waiting.id);

      clock.set(new Date('2026-12-01T04:00:00.000Z'));
      const afterRetry = await answered(retry(waiting.id));

      expect(afterRetry.status).toBe('BOOKED');
      expect(afterRetry.disbursement).toMatchObject({
        disbursementReference: released.disbursement_reference,
        // The time of the first release, not of the retry.
        releasedAt: '2026-12-01T03:00:00.000Z',
        amountCentavos: 15_000_000,
      });
      expect(afterRetry.loanAccount!.bookedAt).toBe('2026-12-01T04:00:00.000Z');
      expect([await coreAccounts(), await releases()]).toEqual([1, 1]);
    });

    it('can be retried again after a retry that fails again', async () => {
      const failedOne = await failed();
      await setNextCall(app, tokens.ella, 'CORE_BANKING', 'OUTAGE');

      const first = await answered(retry(failedOne.id));
      expect(first.status).toBe('BOOKING_FAILED');
      expect(first.booking!.attempts).toBe(2);

      const second = await answered(retry(failedOne.id));
      expect(second.status).toBe('BOOKED');
      expect(second.booking!.attempts).toBe(3);
    });

    it('can fail at the other service on a retry, and book on the next: one account throughout', async () => {
      const failedOne = await failed('CORE_BANKING');
      await setNextCall(app, tokens.ella, 'DISBURSEMENT', 'OUTAGE');

      const first = await answered(retry(failedOne.id));

      expect(first.status).toBe('BOOKING_FAILED');
      expect(first.booking!.lastFailure).toMatchObject({
        service: 'DISBURSEMENT',
        kind: 'NO_ANSWER',
      });
      expect([await coreAccounts(), await releases()]).toEqual([1, 0]);
      const atTheCore = await one<{ account_reference: string }>(
        'SELECT account_reference FROM simulated_core_accounts',
      );

      const second = await answered(retry(failedOne.id));

      expect(second.status).toBe('BOOKED');
      expect(second.loanAccount!.accountReference).toBe(
        atTheCore.account_reference,
      );
      expect([await coreAccounts(), await releases()]).toEqual([1, 1]);
    });

    it('lets the maker retry, and the check stands', async () => {
      const failedOne = await failed();

      const application = await answered(retry(failedOne.id, 'marco'));

      expect(application.status).toBe('BOOKED');
      expect(application.booking).toMatchObject({
        madeBy: { fullName: 'Marco Bautista' },
        checkedBy: { fullName: 'Ella Reyes' },
        checkedAt: failedOne.booking!.checkedAt,
      });
    });

    it('retries only a failed booking: not one awaiting its check, and not a booked loan', async () => {
      const waiting = await pending();
      const alreadyBooked = await booked(joelApproved());

      expectProblem(await retry(waiting.id), 409, '/problems/wrong-state');
      expectProblem(
        await retry(alreadyBooked.id),
        409,
        '/problems/wrong-state',
      );

      expect(await statusOf(waiting.id)).toBe('BOOKING_PENDING_CHECK');
      expect(await coreAccounts()).toBe(1);
    });

    it('keeps the dates of an account already opened when it is retried on a later day', async () => {
      const waiting = await pending();
      await setNextCall(app, tokens.ella, 'CORE_BANKING', 'TIMEOUT');
      await answered(check(waiting.id));

      await onTheNextDay(async (ella) => {
        const response = await http()
          .post(`/api/applications/${waiting.id}/booking/retry`)
          .set(bearer(ella));

        expect(response.status).toBe(200);
        const application = response.body as ApplicationView;
        expect(application.status).toBe('BOOKED');
        expect(application.loanAccount).toMatchObject({
          openedOn: '2026-12-01',
          bookedAt: nextDay.toISOString(),
        });
        expect(application.loanAccount!.schedule[0].dueDate).toBe('2027-01-01');
        // The funds were released on the day of the retry.
        expect(application.disbursement!.releasedAt).toBe(
          nextDay.toISOString(),
        );
      });
    });

    it('opens the account on the day of the retry when none was opened before', async () => {
      const failedOne = await failed();

      await onTheNextDay(async (ella) => {
        const response = await http()
          .post(`/api/applications/${failedOne.id}/booking/retry`)
          .set(bearer(ella));

        expect(response.status).toBe(200);
        const application = response.body as ApplicationView;
        expect(application.loanAccount!.openedOn).toBe('2026-12-02');
        expect(application.loanAccount!.schedule[0].dueDate).toBe('2027-01-02');
      });
    });
  });

  // ------------------------------------------------------- never booked twice

  describe('a loan is never booked twice', () => {
    it('books once when four checks arrive at the same moment: one account, one release, one loan', async () => {
      const waiting = await pending();

      const responses = await sendTogether(
        app,
        waiting.id,
        Array.from({ length: 4 }, () => check(waiting.id)),
      );

      expect(responses.map((each) => each.status).sort()).toEqual([
        200, 409, 409, 409,
      ]);
      for (const response of responses.filter((each) => each.status === 409)) {
        expectProblem(response, 409, '/problems/wrong-state');
      }
      expect(await statusOf(waiting.id)).toBe('BOOKED');
      expect([
        await count('loan_accounts', waiting.id),
        await count('repayment_instalments', waiting.id),
        await count('disbursements', waiting.id),
        await coreAccounts(),
        await releases(),
      ]).toEqual([1, 24, 1, 1, 1]);
      // One check and one result are in the history, not four.
      const history = (await opened(waiting.id, 'ella')).history;
      expect(history.map((entry) => entry.action).slice(-3)).toEqual([
        'BOOKING_SUBMITTED',
        'BOOKING_CHECKED',
        'LOAN_BOOKED',
      ]);
      expect((await opened(waiting.id, 'ella')).booking!.attempts).toBe(1);
    });

    it('books once when four retries arrive at the same moment', async () => {
      const failedOne = await failed();

      const responses = await sendTogether(
        app,
        failedOne.id,
        Array.from({ length: 4 }, (_, index) =>
          retry(failedOne.id, index % 2 === 0 ? 'ella' : 'marco'),
        ),
      );

      expect(responses.map((each) => each.status).sort()).toEqual([
        200, 409, 409, 409,
      ]);
      expect(await statusOf(failedOne.id)).toBe('BOOKED');
      expect([
        await count('loan_accounts', failedOne.id),
        await count('disbursements', failedOne.id),
        await coreAccounts(),
        await releases(),
      ]).toEqual([1, 1, 1, 1]);
    });

    it('is backed by the database: a second booking, loan account or disbursement, and a second use of a key, are each refused', async () => {
      const application = await booked();
      const other = await pending(joelApproved());
      const ids = await one<{
        booking: string;
        account: string;
        user: string;
        other_booking: string;
      }>(
        `SELECT b.id AS booking, a.id AS account, b.made_by_user_id AS "user",
                (SELECT id FROM bookings WHERE application_id = $2) AS other_booking
         FROM bookings b JOIN loan_accounts a ON a.booking_id = b.id
         WHERE b.application_id = $1`,
        [application.id, other.id],
      );
      const key = keyOf(application);
      const freshKey = '33333333-3333-4333-8333-333333333333';
      const insertAccount = (
        applicationId: string,
        bookingId: string,
        reference: string,
      ) =>
        database.query(
          `INSERT INTO loan_accounts (application_id, booking_id, account_reference, provider, mode,
             principal_centavos, tenor_months, monthly_rate_bp, interest_centavos, total_repayable_centavos,
             opened_on, booked_at)
           VALUES ($1, $2, $3, 'simulated-core-banking', 'simulated', 100, 1, 0, 0, 100, '2026-12-01', now())
           RETURNING id`,
          [applicationId, bookingId, reference],
        );
      const insertDisbursement = (
        applicationId: string,
        accountId: string,
        withKey: string,
        reference: string,
      ) =>
        database.query(
          `INSERT INTO disbursements (application_id, loan_account_id, idempotency_key,
             disbursement_reference, provider, mode, amount_centavos, released_at)
           VALUES ($1, $2, $3, $4, 'simulated-disbursement', 'simulated', 100, now())`,
          [applicationId, accountId, withKey, reference],
        );

      // A second booking for the application.
      await expect(
        database.query(
          `INSERT INTO bookings (application_id, idempotency_key, amount_centavos, tenor_months, monthly_rate_bp, made_by_user_id, made_at)
           VALUES ($1, $2, 100, 1, 0, $3, now())`,
          [application.id, freshKey, ids.user],
        ),
      ).rejects.toThrow('bookings_one_per_application');
      // A second loan account for the application.
      await expect(
        insertAccount(application.id, ids.other_booking, 'LN-900001'),
      ).rejects.toThrow('loan_accounts_one_per_application');
      // Another application's loan account, with no disbursement yet, so
      // that each rule about a disbursement can be broken alone.
      const [{ id: otherAccount }] = (await insertAccount(
        other.id,
        ids.other_booking,
        'LN-900002',
      )) as { id: string }[];
      // A second disbursement for the application, against that other
      // account: only "one for an application" is broken.
      await expect(
        insertDisbursement(
          application.id,
          otherAccount,
          freshKey,
          'DSB-900001',
        ),
      ).rejects.toThrow('disbursements_one_per_application');
      // A second disbursement against the booked loan's account, for the
      // other application: only "one for a loan account" is broken.
      await expect(
        insertDisbursement(other.id, ids.account, freshKey, 'DSB-900001'),
      ).rejects.toThrow('disbursements_one_per_loan_account');

      // A disbursement with the same key, for another application: the key's
      // own rule is the only one it breaks.
      await expect(
        insertDisbursement(other.id, otherAccount, key, 'DSB-900002'),
      ).rejects.toThrow('disbursements_key_is_unique');
      // And a second booking with a key already used.
      const third = await maria();
      await expect(
        database.query(
          `INSERT INTO bookings (application_id, idempotency_key, amount_centavos, tenor_months, monthly_rate_bp, made_by_user_id, made_at)
           VALUES ($1, $2, 100, 1, 0, $3, now())`,
          [third.id, key, ids.user],
        ),
      ).rejects.toThrow('bookings_key_is_unique');
    });
  });

  describe('a result is stored only while the application still awaits it', () => {
    // These two tests keep one call waiting at the core while another
    // request finishes, so their API waits long enough for it: ten
    // seconds, where the other tests wait a fifth of one.
    const LONG_WAIT = 10_000;

    it('refuses a check that succeeds after another has failed, and a retry then completes the booking', async () => {
      const waiting = await pending();
      const core = new SteeredCoreBanking();

      await withPorts(
        { core },
        async (broken) => {
          // The first check is kept waiting at the core; the second fails at once.
          core.next('HOLD', 'FAIL');
          const first = Promise.resolve(
            check(waiting.id, 'ella', undefined, broken),
          );
          await core.holding();

          const second = await check(waiting.id, 'ella', undefined, broken);

          expect(second.status).toBe(200);
          expect((second.body as ApplicationView).status).toBe(
            'BOOKING_FAILED',
          );

          // Now the core opens the account for the first, and the funds go out.
          const entries = await count('case_history', waiting.id);
          core.release();
          expectProblem(await first, 409, '/problems/wrong-state');
          // A refused act leaves no entry, also when it is refused this late.
          expect(await count('case_history', waiting.id)).toBe(entries);

          expect(await statusOf(waiting.id)).toBe('BOOKING_FAILED');
          const afterBoth = await opened(waiting.id, 'ella');
          expect(afterBoth.booking!.attempts).toBe(1);
          await expectNoLoan(waiting.id);
          expect([await coreAccounts(), await releases()]).toEqual([1, 1]);
          const atTheCore = await one<{ account_reference: string }>(
            'SELECT account_reference FROM simulated_core_accounts',
          );

          // A retry completes it, under the account already opened.
          const retried = await answered(
            retry(waiting.id, 'ella', undefined, broken),
          );

          expect(retried.status).toBe('BOOKED');
          expect(retried.loanAccount!.accountReference).toBe(
            atTheCore.account_reference,
          );
          expect([await coreAccounts(), await releases()]).toEqual([1, 1]);
        },
        LONG_WAIT,
      );
    });

    it('books the loan for a retry that succeeds after another has failed', async () => {
      const failedOne = await failed();
      const core = new SteeredCoreBanking();

      await withPorts(
        { core },
        async (broken) => {
          core.next('HOLD', 'FAIL');
          const first = Promise.resolve(
            retry(failedOne.id, 'ella', undefined, broken),
          );
          await core.holding();

          const second = await answered(
            retry(failedOne.id, 'marco', undefined, broken),
          );

          expect(second.status).toBe('BOOKING_FAILED');
          expect(second.booking!.attempts).toBe(2);

          core.release();
          const firstAnswer = await answered(first);

          expect(firstAnswer.status).toBe('BOOKED');
          expect(firstAnswer.booking!.attempts).toBe(3);
          expect([
            await count('loan_accounts', failedOne.id),
            await count('disbursements', failedOne.id),
            await coreAccounts(),
            await releases(),
          ]).toEqual([1, 1, 1, 1]);
        },
        LONG_WAIT,
      );
    });
  });

  // ------------------------------------------------ what the database keeps

  describe('what the database keeps', () => {
    it.each([
      [
        'a change to the loan account’s principal',
        'UPDATE loan_accounts SET principal_centavos = 14000000, total_repayable_centavos = 18320000',
        /loan_accounts is permanent/,
      ],
      [
        'a change to an instalment’s amount',
        'UPDATE repayment_instalments SET principal_centavos = 1, amount_centavos = 180001 WHERE number = 1',
        /repayment_instalments is permanent/,
      ],
      [
        'a change to the disbursement’s amount',
        'UPDATE disbursements SET amount_centavos = 1',
        /disbursements is permanent/,
      ],
      [
        'the removal of the disbursement',
        'DELETE FROM disbursements',
        /disbursements is permanent/,
      ],
      [
        'the removal of an instalment',
        'DELETE FROM repayment_instalments WHERE number = 24',
        /repayment_instalments is permanent/,
      ],
      [
        'the removal of the loan account',
        'DELETE FROM loan_accounts',
        /loan_accounts is permanent/,
      ],
      [
        'the removal of every disbursement at once',
        'TRUNCATE disbursements',
        /disbursements is permanent/,
      ],
      [
        'the removal of every instalment at once',
        'TRUNCATE repayment_instalments',
        /repayment_instalments is permanent/,
      ],
      [
        // PostgreSQL refuses to empty a table another refers to unless the
        // other is named too; the table under test comes first, so its own
        // guard is the one that answers.
        'the removal of every loan account at once',
        'TRUNCATE loan_accounts, repayment_instalments, disbursements',
        /loan_accounts is permanent/,
      ],
    ])(
      'keeps a booked loan’s records as they are: refuses %s, made directly on the stored data',
      async (_label, statement, message) => {
        const application = await booked();
        const before = await opened(application.id, 'ella');

        await expect(database.query(statement)).rejects.toThrow(message);

        const after = await opened(application.id, 'ella');
        expect([after.loanAccount, after.disbursement]).toEqual([
          before.loanAccount,
          before.disbursement,
        ]);
        expect(after.loanAccount!.schedule).toHaveLength(24);
      },
    );

    it.each([
      [
        'a change to its idempotency key',
        `UPDATE bookings SET idempotency_key = '44444444-4444-4444-8444-444444444444'`,
        /the key, the terms and the maker of a booking cannot be changed/,
      ],
      [
        'a change to its amount',
        'UPDATE bookings SET amount_centavos = 14000000',
        /the key, the terms and the maker of a booking cannot be changed/,
      ],
      [
        'a change to its maker',
        `UPDATE bookings SET made_by_user_id = (SELECT id FROM users WHERE username = 'rina.aquino')`,
        /the key, the terms and the maker of a booking cannot be changed/,
      ],
      [
        'a change to its checker',
        `UPDATE bookings SET checked_by_user_id = (SELECT id FROM users WHERE username = 'rina.aquino')`,
        /a check is recorded once/,
      ],
      [
        'a lower count of attempts',
        'UPDATE bookings SET attempts = attempts - 1',
        /the count of attempts cannot go down/,
      ],
      [
        'the clearing of its failure',
        `UPDATE bookings SET last_failure_service = NULL, last_failure_kind = NULL,
           last_failure_mode = NULL, last_failed_at = NULL`,
        /a recorded failure cannot be cleared/,
      ],
      ['its removal', 'DELETE FROM bookings', /bookings are permanent/],
    ])(
      'keeps a booking’s key, terms and maker: refuses %s, made directly on the stored data',
      async (_label, statement, message) => {
        // Checked by Ella Reyes, failed, and failed again on a retry: two
        // attempts, so that one fewer is still more than none.
        const failedOne = await failed();
        await setNextCall(app, tokens.ella, 'CORE_BANKING', 'OUTAGE');
        await answered(retry(failedOne.id));
        const key = keyOf(failedOne);
        const stored = () =>
          one('SELECT * FROM bookings WHERE application_id = $1', [
            failedOne.id,
          ]);
        const before = await stored();

        await expect(database.query(statement)).rejects.toThrow(message);

        expect(await stored()).toEqual(before);
        // So a retry still goes out under the key the booking had.
        const retried = await answered(retry(failedOne.id));
        expect(retried.status).toBe('BOOKED');
        expect(keyOf(retried)).toBe(key);
        expect(await coreAccounts(key)).toBe(1);
      },
    );

    it('refuses the removal of every booking at once, by the bookings table’s own guard', async () => {
      const failedOne = await failed();

      // A loan account refers to its booking, so PostgreSQL refuses to empty
      // the bookings table alone before any guard is asked. The tables that
      // refer to it are emptied with it, their own guards switched off inside
      // a transaction that is rolled back: the refusal is then this table's.
      const attempt = database.transaction(async (manager) => {
        for (const table of [
          'loan_accounts',
          'repayment_instalments',
          'disbursements',
        ]) {
          await manager.query(
            `ALTER TABLE ${table} DISABLE TRIGGER ${table}_cannot_be_emptied`,
          );
        }
        await manager.query(
          'TRUNCATE bookings, loan_accounts, repayment_instalments, disbursements',
        );
      });

      await expect(attempt).rejects.toThrow(
        /bookings are permanent: TRUNCATE is not allowed/,
      );
      expect(await count('bookings', failedOne.id)).toBe(1);
      // The transaction was rolled back, so the other guards are still on.
      await expect(database.query('TRUNCATE disbursements')).rejects.toThrow(
        /disbursements is permanent/,
      );
    });

    it('stores every booking record with the tenant identifier', async () => {
      const application = await booked();

      expect(
        await database.query(
          `SELECT 'booking' AS record, tenant_id FROM bookings WHERE application_id = $1
           UNION ALL SELECT 'loan account', tenant_id FROM loan_accounts WHERE application_id = $1
           UNION ALL SELECT DISTINCT 'instalment', i.tenant_id FROM repayment_instalments i
                     JOIN loan_accounts a ON a.id = i.loan_account_id WHERE a.application_id = $1
           UNION ALL SELECT 'disbursement', tenant_id FROM disbursements WHERE application_id = $1`,
          [application.id],
        ),
      ).toEqual([
        { record: 'booking', tenant_id: 'whitebank' },
        { record: 'loan account', tenant_id: 'whitebank' },
        { record: 'instalment', tenant_id: 'whitebank' },
        { record: 'disbursement', tenant_id: 'whitebank' },
      ]);
    });
  });

  // The helpers that rewrite a booking are exercised in
  // booking-access.e2e-spec.ts; this keeps the import honest here.
  it('can exchange a failed booking’s maker and checker for a test, keeping them two users', async () => {
    const failedOne = await failed();

    await exchangeBookingMakerAndChecker(app, failedOne.id);

    const read = await opened(failedOne.id, 'ella');
    expect(read.booking).toMatchObject({
      madeBy: { fullName: 'Ella Reyes' },
      checkedBy: { fullName: 'Marco Bautista' },
    });
  });
});
