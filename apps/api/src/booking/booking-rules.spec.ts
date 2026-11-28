import type {
  DisbursementReceipt,
  LoanAccount,
  RepaymentInstalment,
} from '@whitebank/contracts';
import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from '../applications/application.types';
import { STAFF_ROLES, type StaffRole } from '../auth/staff';
import {
  type BookedTerms,
  type BookingAct,
  bookingActionsFor,
  BOOKING_STATUSES,
  coreAnswerDisagreement,
  disbursementDisagreement,
  isLoanOperations,
  MAX_NAME_LENGTH,
  refusalFor,
  statedProviderMode,
  visibleToLoanOperations,
} from './booking-rules';

/**
 * The rules of a booking, at every boundary.
 *
 * Specs: openspec/specs/booking/spec.md ("A booking act
 * needs an application that can be booked", "Nobody checks their own
 * booking", "The application states what the caller may do about booking",
 * "Lending stores only an answer that agrees with the booking", "Lending
 * stores only a disbursement that agrees with the booking", "An answer that
 * is not well formed does not agree"). ADR-002 R2 and R3, ADR-004 R10.
 */

const MARCO = 'marco-id';
const ELLA = 'ella-id';
const ACTS: BookingAct[] = ['SUBMIT', 'CHECK', 'RETRY'];

describe('booking rules', () => {
  describe('which applications loan operations may see', () => {
    it('are the approved ones and those further along towards being booked', () => {
      expect([...BOOKING_STATUSES]).toEqual([
        'AUTO_APPROVED',
        'APPROVED',
        'BOOKING_PENDING_CHECK',
        'BOOKING_FAILED',
        'BOOKED',
      ]);
      for (const status of APPLICATION_STATUSES) {
        expect([status, visibleToLoanOperations(status)]).toEqual([
          status,
          BOOKING_STATUSES.includes(status),
        ]);
      }
    });

    it('knows the two loan operations roles and no other', () => {
      expect(STAFF_ROLES.filter(isLoanOperations)).toEqual([
        'LOAN_OPS',
        'LOAN_OPS_SUPERVISOR',
      ]);
    });
  });

  describe('why an act is refused, in order', () => {
    const booking = { madeByUserId: MARCO };

    it('answers "not found" for no application, whatever the act', () => {
      for (const act of ACTS) {
        expect(refusalFor(act, ELLA, null, null)).toBe('NOT_FOUND');
      }
    });

    it.each<ApplicationStatus>([
      'DRAFT',
      'SUBMITTED',
      'REFERRED',
      'RECOMMENDED',
      'ESCALATED',
      'DECLINED',
    ])(
      'answers "not found" for an application that is %s: not yet approved, or never',
      (status) => {
        for (const act of ACTS) {
          expect(refusalFor(act, ELLA, { status }, null)).toBe('NOT_FOUND');
        }
      },
    );

    /** For each status loan operations may see: the one act it allows. */
    const allowed: [ApplicationStatus, BookingAct | null][] = [
      ['AUTO_APPROVED', 'SUBMIT'],
      ['APPROVED', 'SUBMIT'],
      ['BOOKING_PENDING_CHECK', 'CHECK'],
      ['BOOKING_FAILED', 'RETRY'],
      ['BOOKED', null],
    ];

    it.each(allowed)(
      '%s allows %s and answers "wrong state" to every other act',
      (status, act) => {
        const has = status === 'AUTO_APPROVED' || status === 'APPROVED';
        for (const each of ACTS) {
          expect([
            each,
            refusalFor(each, ELLA, { status }, has ? null : booking),
          ]).toEqual([each, each === act ? null : 'WRONG_STATE']);
        }
      },
    );

    it('refuses a check by the user who made the booking, by user id', () => {
      const pending = { status: 'BOOKING_PENDING_CHECK' as const };

      expect(refusalFor('CHECK', MARCO, pending, booking)).toBe('OWN_BOOKING');
      expect(refusalFor('CHECK', ELLA, pending, booking)).toBeNull();
    });

    it('checks the status before the maker: the maker checking a booking that is not pending is told "wrong state"', () => {
      for (const status of ['BOOKING_FAILED', 'BOOKED'] as const) {
        expect(refusalFor('CHECK', MARCO, { status }, booking)).toBe(
          'WRONG_STATE',
        );
      }
    });

    it('lets the maker retry: the check was someone else’s, and it stands', () => {
      expect(
        refusalFor('RETRY', MARCO, { status: 'BOOKING_FAILED' }, booking),
      ).toBeNull();
    });

    it('does not apply the maker’s rule to a submission', () => {
      expect(
        refusalFor('SUBMIT', MARCO, { status: 'APPROVED' }, null),
      ).toBeNull();
    });
  });

  describe('what a user may do about a booking', () => {
    const NOTHING = { actions: [], blocked: null };
    const marco = { id: MARCO, role: 'LOAN_OPS' as StaffRole };
    const ella = { id: ELLA, role: 'LOAN_OPS_SUPERVISOR' as StaffRole };
    const madeByMarco = { madeByUserId: MARCO };
    const madeByElla = { madeByUserId: ELLA };

    it.each<ApplicationStatus>(['AUTO_APPROVED', 'APPROVED'])(
      'on an application that is %s: the loan operations user may submit, the supervisor nothing',
      (status) => {
        expect(bookingActionsFor(marco, status, null)).toEqual({
          actions: ['SUBMIT'],
          blocked: null,
        });
        expect(bookingActionsFor(ella, status, null)).toEqual(NOTHING);
      },
    );

    it('on a booking awaiting its check: the supervisor may check, and its maker, a loan operations user, nothing and nothing blocked', () => {
      expect(
        bookingActionsFor(ella, 'BOOKING_PENDING_CHECK', madeByMarco),
      ).toEqual({ actions: ['CHECK'], blocked: null });
      expect(
        bookingActionsFor(marco, 'BOOKING_PENDING_CHECK', madeByMarco),
      ).toEqual(NOTHING);
    });

    it('on a failed booking: both may retry', () => {
      for (const viewer of [marco, ella]) {
        expect(
          bookingActionsFor(viewer, 'BOOKING_FAILED', madeByMarco),
        ).toEqual({ actions: ['RETRY'], blocked: null });
      }
    });

    it('on a booked loan: neither may do anything', () => {
      for (const viewer of [marco, ella]) {
        expect(bookingActionsFor(viewer, 'BOOKED', madeByMarco)).toEqual(
          NOTHING,
        );
      }
    });

    it('tells a supervisor who made the booking that the check is blocked as their own, only while it awaits its check', () => {
      expect(
        bookingActionsFor(ella, 'BOOKING_PENDING_CHECK', madeByElla),
      ).toEqual({ actions: [], blocked: 'OWN_BOOKING' });
      expect(bookingActionsFor(ella, 'BOOKING_FAILED', madeByElla)).toEqual({
        actions: ['RETRY'],
        blocked: null,
      });
      expect(bookingActionsFor(ella, 'BOOKED', madeByElla)).toEqual(NOTHING);
    });

    it.each<StaffRole>(['LOAN_OFFICER', 'APPROVER'])(
      'offers a %s nothing, whatever the status',
      (role) => {
        for (const status of APPLICATION_STATUSES) {
          expect(
            bookingActionsFor({ id: 'someone', role }, status, madeByMarco),
          ).toEqual(NOTHING);
        }
      },
    );

    it('offers nobody anything on an application that is not yet approved', () => {
      for (const status of APPLICATION_STATUSES) {
        if (visibleToLoanOperations(status)) continue;
        for (const viewer of [marco, ella]) {
          expect(bookingActionsFor(viewer, status, null)).toEqual(NOTHING);
        }
      }
    });
  });

  // -------------------------------------------------- the core's answer

  const BOOKING: BookedTerms = {
    amountCentavos: 15_000_000,
    tenorMonths: 24,
    monthlyRateBp: 120,
  };
  const OPENED_ON = '2026-12-01';

  /**
   * The answer the simulated core gives for the booking, written out here:
   * ₱150,000.00 over 24 months at 1.20% a month is 24 equal instalments of
   * ₱8,050.00, due on the first of each month from January 2027. (A lending
   * module, and its tests, import nothing from the simulators.)
   */
  const answer = (): LoanAccount => ({
    provider: { provider: 'simulated-core-banking', mode: 'simulated' },
    accountReference: 'LN-000001',
    principalCentavos: 15_000_000,
    tenorMonths: 24,
    monthlyRateBp: 120,
    interestCentavos: 4_320_000,
    totalRepayableCentavos: 19_320_000,
    openedOn: OPENED_ON,
    schedule: Array.from({ length: 24 }, (_, index) => {
      // December 2026 is month 11 of 2026, counting January as 0.
      const months = 11 + index + 1;
      const year = 2026 + Math.floor(months / 12);
      const month = String((months % 12) + 1).padStart(2, '0');
      return {
        number: index + 1,
        dueDate: `${year}-${month}-01`,
        principalCentavos: 625_000,
        interestCentavos: 180_000,
        amountCentavos: 805_000,
      };
    }),
  });

  /** The answer with one instalment changed. */
  const withInstalment = (
    index: number,
    change: Partial<RepaymentInstalment>,
  ): LoanAccount => {
    const account = answer();
    return {
      ...account,
      schedule: account.schedule.map((instalment, at) =>
        at === index ? { ...instalment, ...change } : instalment,
      ),
    };
  };

  describe('whether the core’s answer agrees with the booking', () => {
    it('agrees as the simulated core gives it', () => {
      expect(coreAnswerDisagreement(BOOKING, answer())).toBeNull();
    });

    it.each<[string, () => LoanAccount, string]>([
      [
        'the principal',
        () => ({ ...answer(), principalCentavos: 15_000_001 }),
        'the principal is not the one booked',
      ],
      [
        'the tenor',
        () => ({ ...answer(), tenorMonths: 23 }),
        'the tenor is not the one booked',
      ],
      [
        'the rate',
        () => ({ ...answer(), monthlyRateBp: 121 }),
        'the rate is not the one booked',
      ],
      [
        'the total to repay',
        () => ({ ...answer(), totalRepayableCentavos: 19_320_001 }),
        'the total to repay is not the principal plus the interest',
      ],
      [
        'one instalment removed',
        () => ({ ...answer(), schedule: answer().schedule.slice(0, 23) }),
        'there are not as many instalments as months',
      ],
      [
        'two instalments’ numbers exchanged',
        () => {
          const account = answer();
          const schedule = account.schedule.map((instalment) =>
            instalment.number === 3
              ? { ...instalment, number: 4 }
              : instalment.number === 4
                ? { ...instalment, number: 3 }
                : instalment,
          );
          return { ...account, schedule };
        },
        'the instalments are not numbered from 1 in order',
      ],
      [
        'one due date made equal to the one before',
        () => withInstalment(5, { dueDate: answer().schedule[4].dueDate }),
        'a due date is not after the one before it',
      ],
      [
        'one due date made 2027-02-30',
        () => withInstalment(1, { dueDate: '2027-02-30' }),
        'a due date is not a calendar date',
      ],
      [
        'the first due date made the opening date',
        () => withInstalment(0, { dueDate: OPENED_ON }),
        'a due date is not after the one before it',
      ],
      [
        'one instalment’s amount',
        () => withInstalment(7, { amountCentavos: 805_001 }),
        'an instalment is not the sum of its two parts',
      ],
      [
        'one principal part',
        () =>
          withInstalment(7, {
            principalCentavos: 624_999,
            amountCentavos: 804_999,
          }),
        'the principal parts do not add up to the principal',
      ],
      [
        'one interest part',
        () =>
          withInstalment(7, {
            interestCentavos: 180_001,
            amountCentavos: 805_001,
          }),
        'the interest parts do not add up to the interest',
      ],
      [
        'one part made negative',
        () => withInstalment(7, { interestCentavos: -180_000 }),
        'an amount is not a whole number of centavos, or is negative',
      ],
      [
        'one amount made a fraction',
        () => withInstalment(7, { amountCentavos: 805_000.5 }),
        'an amount is not a whole number of centavos, or is negative',
      ],
      [
        'one amount made too large to be held exactly',
        () => ({ ...answer(), totalRepayableCentavos: 2 ** 53 }),
        'an amount is not a whole number of centavos, or is negative',
      ],
    ])('does not agree with %s changed', (_label, changed, why) => {
      expect(coreAnswerDisagreement(BOOKING, changed())).toBe(why);
    });

    it.each<[string, () => LoanAccount, string]>([
      [
        'an opening date that is not a date',
        () => ({ ...answer(), openedOn: 'today' }),
        'the opening date is not a calendar date',
      ],
      [
        'no account reference',
        () => ({ ...answer(), accountReference: '' }),
        'the account has no reference that lending accepts',
      ],
      [
        'an account reference that is not text',
        () => ({ ...answer(), accountReference: 42 as never }),
        'the account has no reference that lending accepts',
      ],
      [
        // PostgreSQL refuses this character in text.
        'an account reference with the character NUL in it',
        () => ({ ...answer(), accountReference: 'LN-\u0000001' }),
        'the account has no reference that lending accepts',
      ],
      [
        'an account reference with a line break in it',
        () => ({ ...answer(), accountReference: 'LN-000001\n' }),
        'the account has no reference that lending accepts',
      ],
      [
        'an account reference with a letter outside ASCII',
        () => ({ ...answer(), accountReference: 'LN-00000é' }),
        'the account has no reference that lending accepts',
      ],
      [
        // The database would store another character in its place.
        'an account reference with half of a surrogate pair in it',
        () => ({ ...answer(), accountReference: 'LN-\ud83d' }),
        'the account has no reference that lending accepts',
      ],
      [
        // U+202E turns the text after it round on a screen.
        'an account reference with a character that reverses the text',
        () => ({ ...answer(), accountReference: 'LN-\u202e100000' }),
        'the account has no reference that lending accepts',
      ],
      [
        'an account reference of 101 characters',
        () => ({ ...answer(), accountReference: 'L'.repeat(101) }),
        'the account has no reference that lending accepts',
      ],
      [
        'a provider’s name with the character NUL in it',
        () => ({
          ...answer(),
          provider: { provider: 'some\u0000where', mode: 'simulated' },
        }),
        'the answer does not say which provider produced it, or in which mode',
      ],
      [
        'a provider’s name of 101 characters',
        () => ({
          ...answer(),
          provider: { provider: 'p'.repeat(101), mode: 'simulated' },
        }),
        'the answer does not say which provider produced it, or in which mode',
      ],
      [
        'a provider’s name that is empty',
        () => ({
          ...answer(),
          provider: { provider: '', mode: 'simulated' },
        }),
        'the answer does not say which provider produced it, or in which mode',
      ],
      [
        'a provider’s name that is not text',
        () => ({
          ...answer(),
          provider: { provider: 7 as never, mode: 'simulated' },
        }),
        'the answer does not say which provider produced it, or in which mode',
      ],
      [
        'no provider named',
        () => ({ ...answer(), provider: undefined as never }),
        'the answer does not say which provider produced it, or in which mode',
      ],
      [
        'a mode that is not one',
        () => ({
          ...answer(),
          provider: { provider: 'somewhere', mode: 'pretend' as never },
        }),
        'the answer does not say which provider produced it, or in which mode',
      ],
      [
        'no schedule at all',
        () => ({ ...answer(), schedule: undefined as never }),
        'there are not as many instalments as months',
      ],
      [
        'an amount that is not a number',
        () => ({ ...answer(), interestCentavos: '4320000' as never }),
        'an amount is not a whole number of centavos, or is negative',
      ],
    ])('does not agree with %s', (_label, changed, why) => {
      expect(coreAnswerDisagreement(BOOKING, changed())).toBe(why);
    });

    it('agrees with a reference and a provider’s name of exactly 100 characters, the longest lending stores', () => {
      expect(MAX_NAME_LENGTH).toBe(100);
      expect(
        coreAnswerDisagreement(BOOKING, {
          ...answer(),
          accountReference: 'L'.repeat(100),
          provider: { provider: 'p'.repeat(100), mode: 'simulated' },
        }),
      ).toBeNull();
    });

    it('agrees with an answer whose interest is lower than the formula gives, as long as it adds up: lending holds no formula to tell', () => {
      // Every interest part one centavo lower, and the totals with them.
      const account = answer();
      const schedule = account.schedule.map((instalment) => ({
        ...instalment,
        interestCentavos: instalment.interestCentavos - 1,
        amountCentavos: instalment.amountCentavos - 1,
      }));
      const lowered: LoanAccount = {
        ...account,
        interestCentavos: account.interestCentavos - 24,
        totalRepayableCentavos: account.totalRepayableCentavos - 24,
        schedule,
      };

      // The stated limit of the check (ADR-004, limitations).
      expect(coreAnswerDisagreement(BOOKING, lowered)).toBeNull();
    });

    it('never puts an amount in the sentence it returns', () => {
      const sentences = [
        coreAnswerDisagreement(BOOKING, {
          ...answer(),
          principalCentavos: 15_000_001,
        }),
        coreAnswerDisagreement(
          BOOKING,
          withInstalment(7, { amountCentavos: 1 }),
        ),
      ];
      for (const sentence of sentences) {
        expect(sentence).not.toMatch(/\d/);
      }
    });
  });

  describe('whether the disbursement service’s answer agrees with the booking', () => {
    const receipt = (): DisbursementReceipt => ({
      provider: { provider: 'simulated-disbursement', mode: 'simulated' },
      disbursementReference: 'DSB-000001',
      accountReference: 'LN-000001',
      amountCentavos: 15_000_000,
      releasedAt: '2026-12-01T02:00:00.000Z',
    });

    it('agrees when it released the booking’s principal for the core’s account', () => {
      expect(
        disbursementDisagreement(BOOKING, 'LN-000001', receipt()),
      ).toBeNull();
    });

    it.each<[string, Partial<DisbursementReceipt>, string]>([
      [
        'another amount',
        { amountCentavos: 14_999_999 },
        'the amount released is not the principal booked',
      ],
      [
        'another account',
        { accountReference: 'LN-000002' },
        'the release names another account',
      ],
      [
        'an amount that is not whole',
        { amountCentavos: 15_000_000.5 },
        'the amount released is not a whole number of centavos',
      ],
      [
        'no reference',
        { disbursementReference: '' },
        'the release has no reference that lending accepts',
      ],
      [
        'a reference with the character NUL in it',
        { disbursementReference: 'DSB-\u0000001' },
        'the release has no reference that lending accepts',
      ],
      [
        'a reference of 101 characters',
        { disbursementReference: 'D'.repeat(101) },
        'the release has no reference that lending accepts',
      ],
      [
        'a reference that is not text',
        { disbursementReference: 1 as never },
        'the release has no reference that lending accepts',
      ],
      [
        'a reference with a line break in it',
        { disbursementReference: 'DSB-000001\n' },
        'the release has no reference that lending accepts',
      ],
      [
        'a reference with a letter outside ASCII',
        { disbursementReference: 'DSB-00000é' },
        'the release has no reference that lending accepts',
      ],
      [
        'no time',
        { releasedAt: 'soon' },
        'the release has no time written as an instant in UTC',
      ],
      [
        // Date.parse reads this as a day in 2001.
        'words with a number in them where the time belongs',
        { releasedAt: 'foo 1' },
        'the release has no time written as an instant in UTC',
      ],
      [
        // As text it would be the year 123; as a number, 1970.
        'a number where the time belongs',
        { releasedAt: 123 as never },
        'the release has no time written as an instant in UTC',
      ],
      [
        'a time on 30 February',
        { releasedAt: '2026-02-30T00:00:00.000Z' },
        'the release has no time written as an instant in UTC',
      ],
      [
        'a time in another zone',
        { releasedAt: '2026-12-01T10:00:00+08:00' },
        'the release has no time written as an instant in UTC',
      ],
      [
        'a time with a fraction of ten digits',
        { releasedAt: '2026-12-01T02:00:00.1234567890Z' },
        'the release has no time written as an instant in UTC',
      ],
      [
        'a time in the year 0000',
        { releasedAt: '0000-01-01T00:00:00Z' },
        'the release has no time written as an instant in UTC',
      ],
      [
        // JavaScript would read it as local time.
        'a time that names no zone',
        { releasedAt: '2026-12-01T02:00:00' },
        'the release has no time written as an instant in UTC',
      ],
      [
        'a time before the year 1, which the database does not hold',
        { releasedAt: '-100000-01-01T00:00:00Z' },
        'the release has no time written as an instant in UTC',
      ],
      [
        'a symbol where the time belongs',
        { releasedAt: Symbol('now') as never },
        'the release has no time written as an instant in UTC',
      ],
      [
        'a provider’s name with the character NUL in it',
        { provider: { provider: 'some\u0000where', mode: 'simulated' } },
        'the answer does not say which provider produced it, or in which mode',
      ],
      [
        'a provider’s name that is empty',
        { provider: { provider: '', mode: 'simulated' } },
        'the answer does not say which provider produced it, or in which mode',
      ],
      [
        'a provider’s name that is not text',
        { provider: { provider: 7 as never, mode: 'simulated' } },
        'the answer does not say which provider produced it, or in which mode',
      ],
      [
        'a provider’s name of 101 characters',
        { provider: { provider: 'p'.repeat(101), mode: 'simulated' } },
        'the answer does not say which provider produced it, or in which mode',
      ],
      [
        'no provider named',
        { provider: undefined },
        'the answer does not say which provider produced it, or in which mode',
      ],
    ])('does not agree with %s', (_label, change, why) => {
      expect(
        disbursementDisagreement(BOOKING, 'LN-000001', {
          ...receipt(),
          ...change,
        }),
      ).toBe(why);
    });

    it('agrees with a time written with +00:00, and finer than a millisecond', () => {
      expect(
        disbursementDisagreement(BOOKING, 'LN-000001', {
          ...receipt(),
          releasedAt: '2026-12-01T02:00:00.123456+00:00',
        }),
      ).toBeNull();
    });

    it('agrees with a time written without a fraction, and a reference and a provider’s name of exactly 100 characters', () => {
      expect(
        disbursementDisagreement(BOOKING, 'LN-000001', {
          ...receipt(),
          disbursementReference: 'D'.repeat(100),
          provider: { provider: 'p'.repeat(100), mode: 'simulated' },
          releasedAt: '2026-12-01T02:00:00Z',
        }),
      ).toBeNull();
    });
  });

  // ------------------------------------------- answers that are not answers

  describe('an answer that is not well formed at all', () => {
    it.each<[string, unknown]>([
      ['nothing', undefined],
      ['null', null],
      ['a sentence', 'the account is open'],
      ['a number', 15_000_000],
      ['a list', []],
    ])(
      'refuses %s where an account was expected, and does not throw',
      (_label, notAnAccount) => {
        expect(coreAnswerDisagreement(BOOKING, notAnAccount as never)).toBe(
          'the answer is not an account',
        );
      },
    );

    it.each<[string, unknown]>([
      ['null', null],
      ['nothing', undefined],
      ['a sentence', 'an instalment'],
      ['a number', 805_000],
      ['a list', []],
    ])(
      'refuses a schedule that holds %s where an instalment was expected, and does not throw',
      (_label, notAnInstalment) => {
        const account = answer();
        const schedule = account.schedule.map((instalment, index) =>
          index === 3 ? notAnInstalment : instalment,
        );

        expect(
          coreAnswerDisagreement(BOOKING, { ...account, schedule } as never),
        ).toBe('the schedule holds something that is not an instalment');
      },
    );

    it('does not go through a schedule of the wrong length, however long it says it is', () => {
      // 4294967295 places, all empty. Copying it to look inside would use
      // up the memory of the process.
      const endless: RepaymentInstalment[] = [];
      endless.length = 2 ** 32 - 1;

      expect(
        coreAnswerDisagreement(BOOKING, { ...answer(), schedule: endless }),
      ).toBe('there are not as many instalments as months');
    });

    it('refuses a schedule with a place left empty, and does not throw', () => {
      // Left empty, not set to nothing: `every` and `some` pass over such a
      // place, and a loop over the schedule does not.
      const account = answer();
      const withAGap = [...account.schedule];
      withAGap.length = 23;
      withAGap.length = 24;
      expect(23 in withAGap).toBe(false);

      expect(
        coreAnswerDisagreement(BOOKING, { ...account, schedule: withAGap }),
      ).toBe('the schedule holds something that is not an instalment');
      expect(
        coreAnswerDisagreement(BOOKING, {
          ...account,
          schedule: new Array<RepaymentInstalment>(24),
        }),
      ).toBe('the schedule holds something that is not an instalment');
    });

    it.each<[string, unknown]>([
      ['nothing', undefined],
      ['null', null],
      ['a sentence', 'released'],
      ['a number', 15_000_000],
      ['a list', []],
    ])(
      'refuses %s where a release was expected, and does not throw',
      (_label, notARelease) => {
        expect(
          disbursementDisagreement(BOOKING, 'LN-000001', notARelease as never),
        ).toBe('the answer is not a release');
      },
    );

    it('returns a sentence for anything at all: an account made of the wrong kinds of thing', () => {
      const wrongKinds = {
        provider: 'simulated-core-banking',
        accountReference: 42,
        principalCentavos: null,
        tenorMonths: '24',
        monthlyRateBp: {},
        interestCentavos: [],
        totalRepayableCentavos: true,
        openedOn: 20261201,
        schedule: 'twenty-four instalments',
      };

      expect(typeof coreAnswerDisagreement(BOOKING, wrongKinds as never)).toBe(
        'string',
      );
    });
  });

  describe('the mode an answer states for its provider', () => {
    it.each(['simulated', 'sandbox', 'live'] as const)(
      'is %s when the answer says so',
      (mode) => {
        expect(
          statedProviderMode({ provider: { provider: 'somewhere', mode } }),
        ).toBe(mode);
      },
    );

    it.each<[string, unknown]>([
      ['a mode that does not exist', { provider: { mode: 'pretend' } }],
      ['a mode that is not text', { provider: { mode: 1 } }],
      ['no mode', { provider: { provider: 'somewhere' } }],
      ['no provider', {}],
      ['a provider that is not an object', { provider: 'simulated' }],
      ['null', null],
      ['nothing', undefined],
      ['a sentence', 'simulated'],
    ])('is not taken from %s', (_label, answered) => {
      expect(statedProviderMode(answered)).toBeNull();
    });
  });

  describe('amounts too large to add exactly', () => {
    const LARGEST = Number.MAX_SAFE_INTEGER;
    const large: BookedTerms = {
      amountCentavos: LARGEST,
      tenorMonths: 2,
      monthlyRateBp: 0,
    };
    const largeAnswer = (parts: [number, number]): LoanAccount => ({
      ...answer(),
      principalCentavos: LARGEST,
      tenorMonths: 2,
      monthlyRateBp: 0,
      interestCentavos: 0,
      totalRepayableCentavos: LARGEST,
      schedule: parts.map((principalCentavos, index) => ({
        number: index + 1,
        dueDate: `2027-0${index + 1}-01`,
        principalCentavos,
        interestCentavos: 0,
        amountCentavos: principalCentavos,
      })),
    });

    it('agrees when the parts add up to the largest amount there is', () => {
      expect(
        coreAnswerDisagreement(large, largeAnswer([LARGEST - 1, 1])),
      ).toBeNull();
    });

    it('does not agree when the parts add up to more than can be held exactly: the sum cannot wrap round to the principal', () => {
      expect(coreAnswerDisagreement(large, largeAnswer([LARGEST, 1]))).toBe(
        'the principal parts do not add up to the principal',
      );
      expect(
        coreAnswerDisagreement(large, largeAnswer([LARGEST, LARGEST])),
      ).toBe('the principal parts do not add up to the principal');
    });

    it('does not agree when the principal plus the interest is more than can be held exactly', () => {
      expect(
        coreAnswerDisagreement(large, {
          ...largeAnswer([LARGEST - 1, 1]),
          interestCentavos: 1,
        }),
      ).toBe('the total to repay is not the principal plus the interest');
    });
  });
});
