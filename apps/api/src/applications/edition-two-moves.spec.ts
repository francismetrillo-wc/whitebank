import { STAFF_ROLES } from '../auth/staff';
import { isRoleAllowed } from '../auth/roles.guard';
import {
  ALLOWED_MOVES,
  APPLICATION_STATUSES,
  type ApplicationStatus,
  assertMoveInEditionTwo,
  EDITION_2_MOVES,
  movesOf,
} from './application.types';
import { receivedSummary } from './application-history';

describe('the moves of edition 2.0 (ADR-005 R2)', () => {
  const differing: ApplicationStatus[] = [
    'AUTO_APPROVED',
    'APPROVED',
    'READY_FOR_BOOKING',
    // A referred applicant may be asked for bank statements.
    'REFERRED',
    'STATEMENTS_REQUESTED',
  ];

  /** Spec: statement-request, "A loan officer asks a referred applicant for bank statements". */
  it('a referred application may wait for statements, and one that waits goes only back to review', () => {
    expect(EDITION_2_MOVES.REFERRED).toEqual([
      ...ALLOWED_MOVES.REFERRED,
      'STATEMENTS_REQUESTED',
    ]);
    expect(EDITION_2_MOVES.STATEMENTS_REQUESTED).toEqual(['REFERRED']);
    for (const status of APPLICATION_STATUSES) {
      if (status === 'REFERRED') continue;
      expect(EDITION_2_MOVES[status]).not.toContain('STATEMENTS_REQUESTED');
    }
    expect(() =>
      assertMoveInEditionTwo('STATEMENTS_REQUESTED', 'RECOMMENDED'),
    ).toThrow();
  });

  it('edition 1.0 never waits for statements, and waiting leads nowhere there', () => {
    expect(ALLOWED_MOVES.STATEMENTS_REQUESTED).toEqual([]);
    for (const status of APPLICATION_STATUSES) {
      expect(ALLOWED_MOVES[status]).not.toContain('STATEMENTS_REQUESTED');
    }
  });

  it('an approval goes only to ready for booking, and only a ready application to its booking', () => {
    expect(EDITION_2_MOVES.AUTO_APPROVED).toEqual(['READY_FOR_BOOKING']);
    expect(EDITION_2_MOVES.APPROVED).toEqual(['READY_FOR_BOOKING']);
    expect(EDITION_2_MOVES.READY_FOR_BOOKING).toEqual([
      'BOOKING_PENDING_CHECK',
    ]);
  });

  it('everything else is the table of edition 1.0', () => {
    for (const status of APPLICATION_STATUSES) {
      if (differing.includes(status)) continue;
      expect(EDITION_2_MOVES[status]).toEqual(ALLOWED_MOVES[status]);
    }
  });

  it('edition 1.0 never reaches ready for booking, and it leads nowhere there', () => {
    expect(ALLOWED_MOVES.READY_FOR_BOOKING).toEqual([]);
    for (const status of APPLICATION_STATUSES) {
      expect(ALLOWED_MOVES[status]).not.toContain('READY_FOR_BOOKING');
    }
  });

  it('each edition asks for its own table', () => {
    expect(movesOf(false)).toBe(ALLOWED_MOVES);
    expect(movesOf(true)).toBe(EDITION_2_MOVES);
  });

  it('refuses a move that is not in the table of edition 2.0', () => {
    expect(() =>
      assertMoveInEditionTwo('AUTO_APPROVED', 'READY_FOR_BOOKING'),
    ).not.toThrow();
    expect(() =>
      assertMoveInEditionTwo('READY_FOR_BOOKING', 'BOOKING_PENDING_CHECK'),
    ).not.toThrow();
    expect(() =>
      assertMoveInEditionTwo('AUTO_APPROVED', 'BOOKING_PENDING_CHECK'),
    ).toThrow(
      'An application cannot move from AUTO_APPROVED to BOOKING_PENDING_CHECK.',
    );
    expect(() =>
      assertMoveInEditionTwo('REFERRED', 'READY_FOR_BOOKING'),
    ).toThrow('An application cannot move from REFERRED to READY_FOR_BOOKING.');
  });
});

describe('the channel identity is not staff (ADR-005 R5)', () => {
  it('"any staff member" does not list it', () => {
    expect(STAFF_ROLES).not.toContain('CHANNEL_APP');
    expect(isRoleAllowed(STAFF_ROLES, 'CHANNEL_APP')).toBe(false);
  });

  it('is admitted only where the route names it, and no staff role is admitted there', () => {
    expect(isRoleAllowed(['CHANNEL_APP'], 'CHANNEL_APP')).toBe(true);
    for (const role of STAFF_ROLES) {
      expect(isRoleAllowed(['CHANNEL_APP'], role)).toBe(false);
    }
  });
});

describe('the summary of an arrival', () => {
  it('names the app, the customer, the terms, the consents and the terms version', () => {
    expect(
      receivedSummary('WhiteBank app (simulated)', 'Maria Santos', {
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
      }),
    ).toBe(
      "Received from the WhiteBank app (simulated) on Maria Santos's behalf: ₱150,000.00 over 24 months, with all three consents, terms version 3.2.",
    );
  });
});
