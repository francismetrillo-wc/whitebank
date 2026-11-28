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

  it('lets nothing leave an approval or a decline, and nothing skip the decision', () => {
    expect(ALLOWED_MOVES.AUTO_APPROVED).toEqual([]);
    expect(ALLOWED_MOVES.DECLINED).toEqual([]);
    expect(isAllowedMove('DRAFT', 'AUTO_APPROVED')).toBe(false);
  });
});
