import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from '../applications/application.types';
import type { DisbursementReceipt } from '@whitebank/contracts';
import {
  bookingActionsFor,
  disbursementDisagreement,
  listedForBooking,
  refusalFor,
  signedCostDisagreement,
  visibleToLoanOperations,
} from './booking-rules';

/**
 * The booking rules of edition 2.0, where a booking starts from an
 * application whose offer the borrower has signed (ADR-005 R2).
 *
 * Spec: openspec/changes/add-borrower-journey/specs/booking.
 */
const MARCO = { id: 'marco', role: 'LOAN_OPS' as const };
const ELLA = { id: 'ella', role: 'LOAN_OPS_SUPERVISOR' as const };
const submit = (status: ApplicationStatus, journey: boolean) =>
  refusalFor('SUBMIT', MARCO.id, { status }, null, journey);

describe('submitting a booking in edition 2.0', () => {
  it('a ready application may be submitted', () => {
    expect(submit('READY_FOR_BOOKING', true)).toBeNull();
  });

  it.each<ApplicationStatus>(['AUTO_APPROVED', 'APPROVED'])(
    'an application that is %s is refused for its checklist',
    (status) => {
      expect(submit(status, true)).toBe('CHECKLIST_NOT_PASSED');
    },
  );

  it.each<ApplicationStatus>([
    'BOOKING_PENDING_CHECK',
    'BOOKING_FAILED',
    'BOOKED',
  ])('an application that is %s is in the wrong state', (status) => {
    expect(submit(status, true)).toBe('WRONG_STATE');
  });

  it.each<ApplicationStatus>([
    'DRAFT',
    'SUBMITTED',
    'REFERRED',
    'RECOMMENDED',
    'ESCALATED',
    'DECLINED',
  ])('an application that is %s is not found', (status) => {
    expect(submit(status, true)).toBe('NOT_FOUND');
  });

  it('checking and retrying keep the statuses they need', () => {
    expect(
      refusalFor(
        'CHECK',
        ELLA.id,
        { status: 'BOOKING_PENDING_CHECK' },
        { madeByUserId: MARCO.id },
        true,
      ),
    ).toBeNull();
    expect(
      refusalFor('CHECK', ELLA.id, { status: 'READY_FOR_BOOKING' }, null, true),
    ).toBe('WRONG_STATE');
    expect(
      refusalFor(
        'RETRY',
        MARCO.id,
        { status: 'READY_FOR_BOOKING' },
        null,
        true,
      ),
    ).toBe('WRONG_STATE');
    expect(
      refusalFor(
        'RETRY',
        MARCO.id,
        { status: 'BOOKING_FAILED' },
        { madeByUserId: MARCO.id },
        true,
      ),
    ).toBeNull();
    // The maker still cannot check their own booking.
    expect(
      refusalFor(
        'CHECK',
        ELLA.id,
        { status: 'BOOKING_PENDING_CHECK' },
        { madeByUserId: ELLA.id },
        true,
      ),
    ).toBe('OWN_BOOKING');
  });
});

describe('what may be done about booking in edition 2.0', () => {
  it('the submission is offered to loan operations only for a ready application', () => {
    expect(bookingActionsFor(MARCO, 'READY_FOR_BOOKING', null, true)).toEqual({
      actions: ['SUBMIT'],
      blocked: null,
    });
    for (const status of ['AUTO_APPROVED', 'APPROVED'] as const) {
      expect(bookingActionsFor(MARCO, status, null, true)).toEqual({
        actions: [],
        blocked: null,
      });
      expect(bookingActionsFor(ELLA, status, null, true)).toEqual({
        actions: [],
        blocked: null,
      });
    }
    expect(bookingActionsFor(ELLA, 'READY_FOR_BOOKING', null, true)).toEqual({
      actions: [],
      blocked: null,
    });
  });

  it('the steps from the check onwards are as in edition 1.0', () => {
    for (const status of [
      'BOOKING_PENDING_CHECK',
      'BOOKING_FAILED',
      'BOOKED',
    ] as const) {
      for (const viewer of [MARCO, ELLA]) {
        expect(
          bookingActionsFor(viewer, status, { madeByUserId: MARCO.id }, true),
        ).toEqual(
          bookingActionsFor(viewer, status, { madeByUserId: MARCO.id }),
        );
      }
    }
  });
});

describe('edition 1.0 is as it was', () => {
  it('an approved application is submitted, and a ready one does not exist for booking', () => {
    expect(submit('AUTO_APPROVED', false)).toBeNull();
    expect(submit('APPROVED', false)).toBeNull();
    expect(submit('READY_FOR_BOOKING', false)).toBe('NOT_FOUND');
    expect(bookingActionsFor(MARCO, 'AUTO_APPROVED', null)).toEqual({
      actions: ['SUBMIT'],
      blocked: null,
    });
  });

  it('loan operations see a ready application in edition 2.0 only', () => {
    expect(visibleToLoanOperations('READY_FOR_BOOKING')).toBe(false);
    expect(visibleToLoanOperations('READY_FOR_BOOKING', true)).toBe(true);
    for (const status of APPLICATION_STATUSES) {
      if (status === 'READY_FOR_BOOKING') continue;
      expect(visibleToLoanOperations(status, true)).toBe(
        visibleToLoanOperations(status),
      );
    }
    expect(listedForBooking(false)).not.toContain('READY_FOR_BOOKING');
    expect(listedForBooking(true)).toContain('READY_FOR_BOOKING');
  });
});

/**
 * The two checks edition 2.0 adds to what lending requires of an answer
 * before it stores a loan (ADR-004 R10).
 *
 * Spec: openspec/changes/add-borrower-journey/specs/booking ("The funds
 * are released to the account the offer names", "The loan booked costs
 * what the borrower signed").
 */
describe('the release names the receiving account the booking asked for', () => {
  const BOOKING = {
    amountCentavos: 15_000_000,
    tenorMonths: 24,
    monthlyRateBp: 120,
  };
  const receipt = (
    changes: Partial<DisbursementReceipt> = {},
  ): DisbursementReceipt => ({
    provider: { provider: 'simulated-disbursement', mode: 'simulated' },
    disbursementReference: 'DSB-000001',
    accountReference: 'LN-000001',
    amountCentavos: 15_000_000,
    releasedAt: '2026-12-01T02:00:00.000Z',
    ...changes,
  });
  const disagreement = (answered: DisbursementReceipt, asked: string | null) =>
    disbursementDisagreement(BOOKING, 'LN-000001', answered, asked);

  it('the same account agrees', () => {
    expect(
      disagreement(
        receipt({ receivingAccountReference: 'SAV-10004821' }),
        'SAV-10004821',
      ),
    ).toBeNull();
  });

  it.each<[string, Partial<DisbursementReceipt>]>([
    ['another account', { receivingAccountReference: 'SAV-10007356' }],
    ['no account', {}],
    ['a null account', { receivingAccountReference: null }],
    [
      'an account that differs by case',
      { receivingAccountReference: 'sav-10004821' },
    ],
    [
      'an account with a space after it',
      { receivingAccountReference: 'SAV-10004821 ' },
    ],
  ])('%s does not', (_what, changes) => {
    expect(disagreement(receipt(changes), 'SAV-10004821')).toBe(
      'the release names another receiving account, or none',
    );
  });

  it('a booking that names none, as every booking of edition 1.0, is answered by a release that names none', () => {
    expect(disagreement(receipt(), null)).toBeNull();
    expect(
      disagreement(receipt({ receivingAccountReference: null }), null),
    ).toBeNull();
    expect(
      disagreement(
        receipt({ receivingAccountReference: 'SAV-10004821' }),
        null,
      ),
    ).toBe('the release names a receiving account that was not asked for');
  });

  it('the earlier checks still come first: another amount is reported before the account', () => {
    expect(
      disagreement(
        receipt({
          amountCentavos: 14_999_999,
          receivingAccountReference: 'SAV-10007356',
        }),
        'SAV-10004821',
      ),
    ).toBe('the amount released is not the principal booked');
  });
});

describe('the account the core opened costs what the borrower signed', () => {
  it('the same total agrees', () => {
    expect(
      signedCostDisagreement(19_320_000, {
        totalRepayableCentavos: 19_320_000,
      }),
    ).toBeNull();
  });

  it.each([19_320_001, 19_319_999, 19_320_100, 0])(
    'a total of %i centavos against 19320000 signed does not, and the sentence names no amount',
    (totalRepayableCentavos) => {
      const said = signedCostDisagreement(19_320_000, {
        totalRepayableCentavos,
      });

      expect(said).toBe(
        'the total to repay is not the one the borrower signed',
      );
      expect(said).not.toMatch(/\d/);
    },
  );
});
