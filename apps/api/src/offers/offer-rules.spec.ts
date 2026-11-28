import type { Envelope } from '@whitebank/contracts';
import { APPLICATION_STATUSES } from '../applications/application.types';
import { STAFF_ROLES } from '../auth/staff';
import {
  acceptanceStep,
  accountEnding,
  allMet,
  canPrepareOffer,
  CHECKLIST_LINES,
  checklistOf,
  notPreparedSummary,
  prepareRefusal,
  quoteDisagreement,
  readSignature,
} from './offer-rules';

/**
 * The pure rules of the offer, the signature and the checklist.
 *
 * Spec: openspec/changes/add-borrower-journey/specs/borrower-offer.
 */
const provider = (name: string) => ({ provider: name, mode: 'simulated' });
const MARIA = {
  amountCentavos: 15_000_000,
  tenorMonths: 24,
  monthlyRateBp: 120,
};
const JOEL = {
  amountCentavos: 12_000_000,
  tenorMonths: 36,
  monthlyRateBp: 160,
};
const mariaQuote = (changes: Record<string, unknown> = {}) => ({
  provider: provider('simulated-core-banking'),
  principalCentavos: 15_000_000,
  tenorMonths: 24,
  monthlyRateBp: 120,
  interestCentavos: 4_320_000,
  totalRepayableCentavos: 19_320_000,
  instalments: 24,
  regularInstalmentCentavos: 805_000,
  lastInstalmentCentavos: 805_000,
  ...changes,
});

describe('a quote lending can store', () => {
  it('agrees when it is for the terms and adds up', () => {
    expect(quoteDisagreement(mariaQuote(), MARIA)).toBeNull();
  });

  it('agrees when the last instalment takes what remains', () => {
    expect(
      quoteDisagreement(
        {
          provider: provider('simulated-core-banking'),
          principalCentavos: 12_000_000,
          tenorMonths: 36,
          monthlyRateBp: 160,
          interestCentavos: 6_912_000,
          totalRepayableCentavos: 18_912_000,
          instalments: 36,
          regularInstalmentCentavos: 525_333,
          lastInstalmentCentavos: 525_345,
        },
        JOEL,
      ),
    ).toBeNull();
  });

  it.each([
    [
      'a total that is not the principal plus the interest',
      { interestCentavos: 4_000_000 },
      'the total to repay is not the principal plus the interest',
    ],
    [
      'fewer instalments than months',
      { instalments: 23 },
      'there are not as many instalments as months',
    ],
    [
      'instalments that do not sum to the total',
      { lastInstalmentCentavos: 805_001 },
      'the instalments do not sum to the total to repay',
    ],
    [
      'another principal',
      { principalCentavos: 15_000_001 },
      'the quote is for other terms',
    ],
    ['another tenor', { tenorMonths: 12 }, 'the quote is for other terms'],
    ['another rate', { monthlyRateBp: 140 }, 'the quote is for other terms'],
    [
      'a fraction of a centavo',
      { regularInstalmentCentavos: 805_000.5 },
      'an amount of the quote is not a whole number of centavos',
    ],
    [
      'an amount written as text',
      { totalRepayableCentavos: '19320000' },
      'an amount of the quote is not a whole number of centavos',
    ],
    [
      'a negative interest',
      { interestCentavos: -1 },
      'an amount of the quote is not a whole number of centavos',
    ],
    [
      'an instalment of nothing',
      { lastInstalmentCentavos: 0 },
      'an amount of the quote is not a whole number of centavos',
    ],
    [
      'no word of who made it',
      { provider: undefined },
      'the quote does not say who made it',
    ],
    [
      'a mode that does not exist',
      { provider: { provider: 'x', mode: 'pretend' } },
      'the quote does not say who made it',
    ],
  ])('does not agree with %s', (_name, change, sentence) => {
    expect(quoteDisagreement(mariaQuote(change), MARIA)).toBe(sentence);
  });

  it.each([null, undefined, 'a quote', 42, [], [mariaQuote()]])(
    'does not agree, and does not throw, when it is %j',
    (quote) => {
      expect(quoteDisagreement(quote, MARIA)).toBe('the quote is not a record');
    },
  );
});

describe('what the e-signature service said of an agreement', () => {
  const offer = {
    envelopeReference: 'ENV-000001',
    signerReference: 'CUS-0001',
  };
  const envelope = (changes: Partial<Envelope> = {}): Envelope => ({
    provider: { provider: 'simulated-e-signature', mode: 'simulated' },
    envelopeReference: 'ENV-000001',
    signerReference: 'CUS-0001',
    signed: true,
    signedByReference: 'CUS-0001',
    signedAt: '2026-12-01T02:05:00.000Z',
    signatureReference: 'SIG-000001',
    ...changes,
  });

  it('signed by the offer’s signer, with the reference and the time', () => {
    expect(readSignature(envelope(), offer)).toEqual({
      state: 'SIGNED',
      signatureReference: 'SIG-000001',
      signedAt: '2026-12-01T02:05:00.000Z',
    });
  });

  it('not signed', () => {
    expect(
      readSignature(
        envelope({
          signed: false,
          signedByReference: null,
          signedAt: null,
          signatureReference: null,
        }),
        offer,
      ),
    ).toEqual({ state: 'NOT_SIGNED' });
  });

  it('signed by someone else is not signed', () => {
    expect(
      readSignature(envelope({ signedByReference: 'CUS-0002' }), offer),
    ).toEqual({ state: 'NOT_SIGNED' });
  });

  it.each([
    ['a time that is not an instant in UTC', { signedAt: 'yesterday' }],
    ['a time in another zone', { signedAt: '2026-12-01T10:05:00+08:00' }],
    ['no time', { signedAt: null }],
    [
      'a signature reference of 101 characters',
      { signatureReference: 'S'.repeat(101) },
    ],
    ['no signature reference', { signatureReference: null }],
    ['another envelope', { envelopeReference: 'ENV-000002' }],
  ])('"signed" with %s is not an answer that can be used', (_name, change) => {
    expect(readSignature(envelope(change), offer)).toEqual({
      state: 'UNUSABLE',
    });
  });
});

describe('the pre-booking checklist', () => {
  const byPolicy = { approvedBy: null, policyVersion: 'v2' };
  const awaiting = {
    receivingAccountReference: 'SAV-10004821',
    acceptedAt: null,
    signedAt: null,
    signatureReference: null,
  };
  const signed = {
    ...awaiting,
    acceptedAt: new Date('2026-12-01T02:06:00.000Z'),
    signedAt: new Date('2026-12-01T02:05:00.000Z'),
    signatureReference: 'SIG-000001',
  };

  it('has four lines, in order, each with what it requires', () => {
    const lines = checklistOf(byPolicy, awaiting);

    expect(lines.map((line) => line.id)).toEqual([...CHECKLIST_LINES]);
    expect(lines.map((line) => line.label)).toEqual([
      'Approval complete',
      'Offer accepted by the borrower',
      'Loan agreement signed',
      'Receiving account on file',
    ]);
  });

  it('while the offer awaits the borrower: two lines met, two waiting for the borrower', () => {
    expect(
      checklistOf(byPolicy, awaiting).map((line) => [
        line.id,
        line.met,
        line.detail,
      ]),
    ).toEqual([
      ['APPROVAL', true, 'Approved automatically by policy v2.'],
      ['OFFER_ACCEPTED', false, 'Waiting for the borrower to accept.'],
      ['AGREEMENT_SIGNED', false, 'Waiting for the borrower to sign.'],
      ['RECEIVING_ACCOUNT', true, 'The funds go to the account ending 4821.'],
    ]);
    expect(allMet(checklistOf(byPolicy, awaiting))).toBe(false);
  });

  it('once signed: all four met, with the signature reference and the time of signing', () => {
    const lines = checklistOf(byPolicy, signed);

    expect(allMet(lines)).toBe(true);
    expect(lines[1]).toMatchObject({
      met: true,
      detail: 'Accepted by the borrower.',
      at: '2026-12-01T02:06:00.000Z',
    });
    expect(lines[2]).toMatchObject({
      met: true,
      detail: 'Signed: signature SIG-000001.',
      at: '2026-12-01T02:05:00.000Z',
    });
  });

  it('names the approver when a person approved', () => {
    expect(
      checklistOf(
        { approvedBy: 'Rina Aquino', policyVersion: null },
        awaiting,
      )[0],
    ).toMatchObject({ met: true, detail: 'Approved by Rina Aquino.' });
  });

  it('with no offer: the approval is met, and the other three say that no offer has been prepared', () => {
    const lines = checklistOf(byPolicy, null);

    expect(lines.map((line) => line.met)).toEqual([true, false, false, false]);
    for (const line of lines.slice(1)) {
      expect(line.detail).toBe('No offer has been prepared.');
    }
  });

  it('a signature without its reference does not meet the line', () => {
    expect(
      checklistOf(byPolicy, { ...signed, signatureReference: null })[2].met,
    ).toBe(false);
  });

  it('shows an account by its last four characters', () => {
    expect(accountEnding('SAV-10007356')).toBe('7356');
  });
});

describe('who may prepare an offer, and when', () => {
  it('an approved application with no offer may have one prepared', () => {
    expect(prepareRefusal({ status: 'AUTO_APPROVED' }, false)).toBeNull();
    expect(prepareRefusal({ status: 'APPROVED' }, false)).toBeNull();
  });

  it('one that already has an offer, or has moved on, is in the wrong state', () => {
    expect(prepareRefusal({ status: 'AUTO_APPROVED' }, true)).toBe(
      'WRONG_STATE',
    );
    for (const status of [
      'READY_FOR_BOOKING',
      'BOOKING_PENDING_CHECK',
      'BOOKING_FAILED',
      'BOOKED',
    ] as const) {
      expect(prepareRefusal({ status }, true)).toBe('WRONG_STATE');
    }
  });

  it('one not yet approved, or that does not exist, is not found', () => {
    expect(prepareRefusal(null, false)).toBe('NOT_FOUND');
    for (const status of [
      'DRAFT',
      'SUBMITTED',
      'REFERRED',
      'RECOMMENDED',
      'ESCALATED',
      'DECLINED',
    ] as const) {
      expect(prepareRefusal({ status }, false)).toBe('NOT_FOUND');
    }
  });

  it('only loan operations are told that an offer can be prepared, and only while it can', () => {
    for (const role of STAFF_ROLES) {
      expect([role, canPrepareOffer(role, 'AUTO_APPROVED', false)]).toEqual([
        role,
        role === 'LOAN_OPS' || role === 'LOAN_OPS_SUPERVISOR',
      ]);
    }
    expect(canPrepareOffer('CHANNEL_APP', 'AUTO_APPROVED', false)).toBe(false);
    expect(canPrepareOffer('LOAN_OPS', 'AUTO_APPROVED', true)).toBe(false);
    expect(canPrepareOffer('LOAN_OPS', 'REFERRED', false)).toBe(false);
  });
});

describe('what an acceptance meets', () => {
  const awaiting = { acceptedAt: null };
  const accepted = { acceptedAt: new Date('2026-12-01T02:06:00.000Z') };

  it('an offer awaiting the borrower goes ahead', () => {
    expect(acceptanceStep({ status: 'AUTO_APPROVED' }, awaiting)).toBe(
      'PROCEED',
    );
    expect(acceptanceStep({ status: 'APPROVED' }, awaiting)).toBe('PROCEED');
  });

  it('an offer accepted before is answered as it stands, at every later status', () => {
    for (const status of [
      'READY_FOR_BOOKING',
      'BOOKING_PENDING_CHECK',
      'BOOKING_FAILED',
      'BOOKED',
    ] as const) {
      expect(acceptanceStep({ status }, accepted)).toBe('ALREADY_ACCEPTED');
    }
    expect(acceptanceStep({ status: 'AUTO_APPROVED' }, accepted)).toBe(
      'ALREADY_ACCEPTED',
    );
  });

  it('no application, or a draft, is not found', () => {
    expect(acceptanceStep(null, null)).toBe('NOT_FOUND');
    expect(acceptanceStep({ status: 'DRAFT' }, null)).toBe('NOT_FOUND');
  });

  it('no offer, or an application that is not approved, is the wrong state', () => {
    expect(acceptanceStep({ status: 'AUTO_APPROVED' }, null)).toBe(
      'WRONG_STATE',
    );
    for (const status of [
      'SUBMITTED',
      'REFERRED',
      'RECOMMENDED',
      'ESCALATED',
      'DECLINED',
    ] as const) {
      expect(acceptanceStep({ status }, null)).toBe('WRONG_STATE');
    }
  });

  it('has an answer for every status', () => {
    for (const status of APPLICATION_STATUSES) {
      expect([
        'PROCEED',
        'ALREADY_ACCEPTED',
        'NOT_FOUND',
        'WRONG_STATE',
      ]).toContain(acceptanceStep({ status }, awaiting));
    }
  });
});

describe('why an offer was not prepared, in words', () => {
  it.each([
    [
      { kind: 'NO_ANSWER', service: 'E_SIGNATURE', reason: 'OUTAGE' },
      'Offer not prepared: the e-signature service did not answer (outage).',
    ],
    [
      { kind: 'NO_ANSWER', service: 'CUSTOMER_PROFILE', reason: 'TIMEOUT' },
      'Offer not prepared: the customer profile service did not answer (timeout).',
    ],
    [
      { kind: 'NO_ANSWER', service: 'CORE_BANKING', reason: 'ERROR' },
      'Offer not prepared: the core banking service did not answer (error).',
    ],
    [
      { kind: 'UNUSABLE', service: 'CORE_BANKING' },
      'Offer not prepared: the core banking service gave no usable answer.',
    ],
    [
      { kind: 'NO_ACCOUNT' },
      'Offer not prepared: the customer has no account on file.',
    ],
  ] as const)('%j', (failure, sentence) => {
    expect(notPreparedSummary(failure)).toBe(sentence);
  });
});
