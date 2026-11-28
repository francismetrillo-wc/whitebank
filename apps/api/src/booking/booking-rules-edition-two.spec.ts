import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from '../applications/application.types';
import {
  bookingActionsFor,
  listedForBooking,
  refusalFor,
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
