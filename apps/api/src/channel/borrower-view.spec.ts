import type { ApplicationEntity } from '../applications/application.entity';
import type { OfferEntity } from '../offers/offer.entity';
import type { StatementRequestEntity } from '../statements/statement-request.entity';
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
    ['STATEMENTS_REQUESTED', 'STATEMENTS_NEEDED'],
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
      statements: null,
      offer: null,
      loan: null,
    });
  });

  /**
   * Spec: channel-intake, "What the app is told about a customer's
   * applications"; statement-request, "What the borrower is told".
   */
  it('carries a request for bank statements as asked for and as received, and nothing of their analysis', () => {
    const request = {
      months: 3,
      requestedAt: new Date('2026-12-01T03:00:00.000Z'),
      receivedAt: null,
      // Everything staff see of the analysis, none of which is told.
      analysisResult: 'CONFIRMED',
      monthsCovered: 3,
      averageMonthlyIncomeCentavos: 5_480_000,
      declaredMonthlyIncomeCentavos: 5_600_000,
      tolerancePercent: 10,
      policyVersion: 'v2',
      accountReference: 'SAV-10007356',
      analysisProvider: 'simulated-customer-profile',
      analysisMode: 'simulated',
      analysedAt: new Date('2026-12-01T04:00:00.000Z'),
      requestedById: 'paolo-id',
    } as unknown as StatementRequestEntity;

    const waiting = toBorrowerView(
      application({ status: 'STATEMENTS_REQUESTED' }),
      null,
      null,
      request,
    );
    expect(waiting.borrowerStatus).toBe('STATEMENTS_NEEDED');
    expect(waiting.statements).toEqual({
      months: 3,
      requestedAt: '2026-12-01T03:00:00.000Z',
      receivedAt: null,
    });

    const received = toBorrowerView(
      application({ status: 'REFERRED' }),
      null,
      null,
      {
        ...request,
        receivedAt: new Date('2026-12-01T04:00:00.000Z'),
      },
    );
    expect(received.borrowerStatus).toBe('RECEIVED');
    expect(received.statements).toEqual({
      months: 3,
      requestedAt: '2026-12-01T03:00:00.000Z',
      receivedAt: '2026-12-01T04:00:00.000Z',
    });
    const told = JSON.stringify(received);
    for (const hidden of [
      'CONFIRMED',
      '5480000',
      'v2',
      'SAV-',
      'paolo',
      'tolerance',
    ]) {
      expect(told).not.toContain(hidden);
    }
  });

  it('carries the offer once prepared, each part naming its provider, and reads as an offer ready until it is accepted', () => {
    const offer = {
      amountCentavos: 15_000_000,
      tenorMonths: 24,
      monthlyRateBp: 120,
      interestCentavos: 4_320_000,
      totalRepayableCentavos: 19_320_000,
      instalments: 24,
      regularInstalmentCentavos: 805_000,
      lastInstalmentCentavos: 805_000,
      quoteProvider: 'simulated-core-banking',
      quoteMode: 'simulated',
      receivingAccountReference: 'SAV-10004821',
      accountProvider: 'simulated-customer-profile',
      accountMode: 'simulated',
      envelopeReference: 'ENV-000001',
      signerReference: 'CUS-0001',
      signerName: 'Maria Santos',
      signatureProvider: 'simulated-e-signature',
      signatureMode: 'simulated',
      preparedAt: new Date('2026-12-01T02:00:01.000Z'),
      acceptedAt: null,
      signedAt: null,
      signatureReference: null,
      checklist: null,
    } as unknown as OfferEntity;

    const awaiting = toBorrowerView(
      application({ status: 'AUTO_APPROVED' }),
      offer,
    );
    expect(awaiting.borrowerStatus).toBe('OFFER_READY');
    expect(awaiting.offer).toEqual({
      state: 'AWAITING_BORROWER',
      amountCentavos: 15_000_000,
      tenorMonths: 24,
      monthlyRateBp: 120,
      cost: {
        interestCentavos: 4_320_000,
        totalRepayableCentavos: 19_320_000,
        instalments: 24,
        regularInstalmentCentavos: 805_000,
        lastInstalmentCentavos: 805_000,
        provider: { provider: 'simulated-core-banking', mode: 'simulated' },
      },
      receivingAccount: {
        accountReference: 'SAV-10004821',
        provider: { provider: 'simulated-customer-profile', mode: 'simulated' },
      },
      agreement: {
        envelopeReference: 'ENV-000001',
        signerName: 'Maria Santos',
        signatureReference: null,
        signedAt: null,
        provider: { provider: 'simulated-e-signature', mode: 'simulated' },
      },
      preparedAt: '2026-12-01T02:00:01.000Z',
      acceptedAt: null,
    });

    const signed = toBorrowerView(
      application({ status: 'READY_FOR_BOOKING' }),
      {
        ...offer,
        acceptedAt: new Date('2026-12-01T02:06:00.000Z'),
        signedAt: new Date('2026-12-01T02:05:00.000Z'),
        signatureReference: 'SIG-000001',
      },
    );
    expect(signed.borrowerStatus).toBe('SIGNED');
    expect(signed.offer).toMatchObject({
      state: 'ACCEPTED',
      acceptedAt: '2026-12-01T02:06:00.000Z',
      agreement: {
        signatureReference: 'SIG-000001',
        signedAt: '2026-12-01T02:05:00.000Z',
      },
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
