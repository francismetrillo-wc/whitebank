import type { ProviderMode } from '@whitebank/contracts';
import type { OfferEntity } from './offer.entity';
import type { ChecklistLine } from './offer-rules';

/** Which provider produced a part of an offer, and in which mode. */
export interface ProviderLabel {
  provider: string;
  mode: ProviderMode;
}

/**
 * An offer, as the API returns it to staff and, without anything of
 * staff's, to the borrower's app. Every part a simulated service produced
 * says so (AGENTS.md: labelled in the response).
 */
export interface OfferView {
  /** Whether the borrower has yet to accept, or has accepted and signed. */
  state: 'AWAITING_BORROWER' | 'ACCEPTED';
  /** Integer centavos (ADR-001 R1). */
  amountCentavos: number;
  tenorMonths: number;
  /** Basis points a month (ADR-001 R2). */
  monthlyRateBp: number;
  /** What the loan costs, as the core quoted it. Lending calculated none of it. */
  cost: {
    interestCentavos: number;
    totalRepayableCentavos: number;
    instalments: number;
    regularInstalmentCentavos: number;
    lastInstalmentCentavos: number;
    provider: ProviderLabel;
  };
  /** The borrower's deposit account the funds go to. */
  receivingAccount: { accountReference: string; provider: ProviderLabel };
  /** The agreement at the e-signature service. */
  agreement: {
    envelopeReference: string;
    signerName: string;
    /** Null until signed. */
    signatureReference: string | null;
    /** ISO 8601, UTC. Null until signed. */
    signedAt: string | null;
    provider: ProviderLabel;
  };
  /** ISO 8601, UTC. */
  preparedAt: string;
  /** ISO 8601, UTC. Null until accepted. */
  acceptedAt: string | null;
}

export const toOfferView = (offer: OfferEntity): OfferView => ({
  state: offer.acceptedAt ? 'ACCEPTED' : 'AWAITING_BORROWER',
  amountCentavos: offer.amountCentavos,
  tenorMonths: offer.tenorMonths,
  monthlyRateBp: offer.monthlyRateBp,
  cost: {
    interestCentavos: offer.interestCentavos,
    totalRepayableCentavos: offer.totalRepayableCentavos,
    instalments: offer.instalments,
    regularInstalmentCentavos: offer.regularInstalmentCentavos,
    lastInstalmentCentavos: offer.lastInstalmentCentavos,
    provider: { provider: offer.quoteProvider, mode: offer.quoteMode },
  },
  receivingAccount: {
    accountReference: offer.receivingAccountReference,
    provider: { provider: offer.accountProvider, mode: offer.accountMode },
  },
  agreement: {
    envelopeReference: offer.envelopeReference,
    signerName: offer.signerName,
    signatureReference: offer.signatureReference,
    signedAt: offer.signedAt?.toISOString() ?? null,
    provider: { provider: offer.signatureProvider, mode: offer.signatureMode },
  },
  preparedAt: offer.preparedAt.toISOString(),
  acceptedAt: offer.acceptedAt?.toISOString() ?? null,
});

/**
 * A document of a case. There is one kind in this release, and no file
 * behind it: the document is a reference and a time at the simulated
 * e-signature service, and says so.
 */
export interface DocumentView {
  kind: 'LOAN_AGREEMENT';
  title: string;
  state: 'SENT_FOR_SIGNATURE' | 'SIGNED';
  envelopeReference: string;
  signatureReference: string | null;
  /** ISO 8601, UTC. */
  signedAt: string | null;
  /** Always false: no file is generated or kept. */
  hasFile: false;
  provider: ProviderLabel;
}

export const documentsOf = (offer: OfferEntity | null): DocumentView[] =>
  offer === null
    ? []
    : [
        {
          kind: 'LOAN_AGREEMENT',
          title: 'Loan agreement and disclosure statement',
          state: offer.signedAt ? 'SIGNED' : 'SENT_FOR_SIGNATURE',
          envelopeReference: offer.envelopeReference,
          signatureReference: offer.signatureReference,
          signedAt: offer.signedAt?.toISOString() ?? null,
          hasFile: false,
          provider: {
            provider: offer.signatureProvider,
            mode: offer.signatureMode,
          },
        },
      ];

/**
 * What edition 2.0 adds to an application returned to staff: its offer,
 * its documents, its pre-booking checklist, and whether the signed-in user
 * may ask for the offer to be prepared.
 */
export interface OfferParts {
  offer: OfferView | null;
  documents: DocumentView[];
  /** Null before approval: there is nothing to book yet. */
  checklist: ChecklistLine[] | null;
  canPrepareOffer: boolean;
  /** Why there is no offer, when one was tried and not prepared. */
  offerNotPrepared: string | null;
}
