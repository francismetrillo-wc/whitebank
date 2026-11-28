import {
  ALLOWED_MOVES,
  APPLICATION_STATUSES,
  type ApplicationStatus,
  assertMove,
  isAllowedMove,
} from './application.types';

describe('moves between statuses', () => {
  const allowed: [ApplicationStatus, ApplicationStatus][] = [
    ['DRAFT', 'SUBMITTED'],
    ['SUBMITTED', 'AUTO_APPROVED'],
    ['SUBMITTED', 'REFERRED'],
    ['SUBMITTED', 'DECLINED'],
    // A referral made without a service is decided again.
    ['REFERRED', 'AUTO_APPROVED'],
    ['REFERRED', 'REFERRED'],
    ['REFERRED', 'DECLINED'],
    // The review of a referral: a loan officer recommends...
    ['REFERRED', 'RECOMMENDED'],
    // ...and an approver approves, declines, returns or escalates.
    ['RECOMMENDED', 'APPROVED'],
    ['RECOMMENDED', 'DECLINED'],
    ['RECOMMENDED', 'REFERRED'],
    ['RECOMMENDED', 'ESCALATED'],
    // An escalated case is decided or returned; it is not escalated again.
    ['ESCALATED', 'APPROVED'],
    ['ESCALATED', 'DECLINED'],
    ['ESCALATED', 'REFERRED'],
    // An approval, by the policy or by a person, is submitted for booking.
    ['AUTO_APPROVED', 'BOOKING_PENDING_CHECK'],
    ['APPROVED', 'BOOKING_PENDING_CHECK'],
    // The check books the loan, or the booking fails.
    ['BOOKING_PENDING_CHECK', 'BOOKED'],
    ['BOOKING_PENDING_CHECK', 'BOOKING_FAILED'],
    // A failed booking is retried: it books, or fails again.
    ['BOOKING_FAILED', 'BOOKED'],
    ['BOOKING_FAILED', 'BOOKING_FAILED'],
  ];

  it.each(allowed)('allows %s to %s', (from, to) => {
    expect(isAllowedMove(from, to)).toBe(true);
    expect(() => assertMove(from, to)).not.toThrow();
  });

  it('refuses every other move', () => {
    const listed = new Set(allowed.map(([from, to]) => `${from}>${to}`));
    for (const from of APPLICATION_STATUSES) {
      for (const to of APPLICATION_STATUSES) {
        if (listed.has(`${from}>${to}`)) continue;
        expect([from, to, isAllowedMove(from, to)]).toEqual([from, to, false]);
        expect(() => assertMove(from, to)).toThrow(
          `An application cannot move from ${from} to ${to}.`,
        );
      }
    }
  });

  it('has an entry for every status, so none can be forgotten', () => {
    expect(Object.keys(ALLOWED_MOVES).sort()).toEqual(
      [...APPLICATION_STATUSES].sort(),
    );
  });

  it('lets an approval go only to booking, nothing leave a decline, and nothing skip the decision', () => {
    expect(ALLOWED_MOVES.AUTO_APPROVED).toEqual(['BOOKING_PENDING_CHECK']);
    expect(ALLOWED_MOVES.APPROVED).toEqual(['BOOKING_PENDING_CHECK']);
    expect(ALLOWED_MOVES.DECLINED).toEqual([]);
    expect(isAllowedMove('DRAFT', 'AUTO_APPROVED')).toBe(false);
  });

  it('lets nothing be booked without a check, a failed booking fail again, and nothing leave a booked loan', () => {
    expect(isAllowedMove('AUTO_APPROVED', 'BOOKED')).toBe(false);
    expect(isAllowedMove('APPROVED', 'BOOKED')).toBe(false);
    expect(isAllowedMove('BOOKING_FAILED', 'BOOKING_FAILED')).toBe(true);
    expect(isAllowedMove('BOOKING_FAILED', 'BOOKING_PENDING_CHECK')).toBe(
      false,
    );
    expect(
      isAllowedMove('BOOKING_PENDING_CHECK', 'BOOKING_PENDING_CHECK'),
    ).toBe(false);
    expect(ALLOWED_MOVES.BOOKED).toEqual([]);
  });

  it('lets nothing reach an approver without a recommendation, and no person approve without one', () => {
    expect(isAllowedMove('REFERRED', 'APPROVED')).toBe(false);
    expect(isAllowedMove('REFERRED', 'ESCALATED')).toBe(false);
    expect(isAllowedMove('SUBMITTED', 'RECOMMENDED')).toBe(false);
    expect(isAllowedMove('SUBMITTED', 'APPROVED')).toBe(false);
  });
});
