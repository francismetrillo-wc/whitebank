import type { ApplicationEntity } from '../applications/application.entity';
import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
} from '../applications/application.types';
import {
  BORROWER_STATUSES,
  borrowerStatusOf,
  toBorrowerView,
} from './borrower-view';

type PastDraft = Exclude<ApplicationStatus, 'DRAFT'>;

describe('the borrower status of an application', () => {
  it.each<[PastDraft, string]>([
    ['SUBMITTED', 'RECEIVED'],
    ['REFERRED', 'RECEIVED'],
    ['RECOMMENDED', 'RECEIVED'],
    ['ESCALATED', 'RECEIVED'],
    ['AUTO_APPROVED', 'RECEIVED'],
    ['APPROVED', 'RECEIVED'],
    ['READY_FOR_BOOKING', 'SIGNED'],
    ['BOOKING_PENDING_CHECK', 'SIGNED'],
    ['BOOKING_FAILED', 'SIGNED'],
    ['BOOKED', 'RELEASED'],
    ['DECLINED', 'NOT_APPROVED'],
  ])('%s with no offer awaiting the borrower reads %s', (status, expected) => {
    expect(borrowerStatusOf(status, false)).toBe(expected);
  });

  it.each<PastDraft>(['AUTO_APPROVED', 'APPROVED'])(
    '%s with an offer awaiting the borrower reads OFFER_READY',
    (status) => {
      expect(borrowerStatusOf(status, true)).toBe('OFFER_READY');
    },
  );

  it('an offer changes nothing for any other status', () => {
    for (const status of APPLICATION_STATUSES) {
      if (['DRAFT', 'AUTO_APPROVED', 'APPROVED'].includes(status)) continue;
      expect(borrowerStatusOf(status as PastDraft, true)).toBe(
        borrowerStatusOf(status as PastDraft, false),
      );
    }
  });

  it('has an answer for every status past a draft, and only the five words', () => {
    for (const status of APPLICATION_STATUSES) {
      if (status === 'DRAFT') continue;
      expect(BORROWER_STATUSES).toContain(borrowerStatusOf(status, false));
    }
  });
});

describe('the borrower view', () => {
  const application = (
    overrides: Partial<ApplicationEntity> = {},
  ): ApplicationEntity =>
    ({
      id: '6f1c2e0a-0000-4000-8000-000000000001',
      reference: 'APP-000001',
      status: 'REFERRED',
      channel: 'WHITEBANK_APP',
      requestedAmountCentavos: 20_000_000,
      requestedTenorMonths: 36,
      declaredMonthlyIncomeCentavos: 5_600_000,
      submittedAt: new Date('2026-12-01T02:00:00.000Z'),
      approvedGrade: 'C',
      ...overrides,
    }) as ApplicationEntity;

  it('carries the reference, the channel, what was asked for, where it stands and when it was submitted, and nothing else', () => {
    expect(toBorrowerView(application())).toEqual({
      id: '6f1c2e0a-0000-4000-8000-000000000001',
      reference: 'APP-000001',
      channel: 'WHITEBANK_APP',
      borrowerStatus: 'RECEIVED',
      requestedAmountCentavos: 20_000_000,
      requestedTenorMonths: 36,
      submittedAt: '2026-12-01T02:00:00.000Z',
    });
  });

  it('refuses a draft: a draft is never shown to a borrower', () => {
    expect(() => toBorrowerView(application({ status: 'DRAFT' }))).toThrow(
      'A draft has no borrower view.',
    );
    expect(() => toBorrowerView(application({ submittedAt: null }))).toThrow(
      'A draft has no borrower view.',
    );
  });
});
