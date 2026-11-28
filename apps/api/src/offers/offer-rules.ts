import type {
  Envelope,
  LoanQuote,
  ProviderMode,
  UnavailableReason,
} from '@whitebank/contracts';
import type { ApplicationStatus } from '../applications/application.types';
import type { Role } from '../auth/staff';
import { isUtcInstant } from '../common/calendar-date';

/**
 * The rules of the offer made to the borrower in edition 2.0, as pure
 * functions: no database, no clock, no service. The service applies them,
 * inside the transaction of each act where a stored record decides.
 */

/** The statuses an application has while it is approved and not yet signed. */
export const APPROVED_STATUSES: readonly ApplicationStatus[] = [
  'AUTO_APPROVED',
  'APPROVED',
];

/** Ready for booking, or further along: its offer was accepted and signed. */
export const SIGNED_STATUSES: readonly ApplicationStatus[] = [
  'READY_FOR_BOOKING',
  'BOOKING_PENDING_CHECK',
  'BOOKING_FAILED',
  'BOOKED',
];

const PRINTABLE_ASCII_1_TO_100 = /^[\x20-\x7E]{1,100}$/;
const PROVIDER_MODES: readonly string[] = ['simulated', 'sandbox', 'live'];

/** A reference from outside lending: 1 to 100 printable ASCII characters. */
export const isReference = (value: unknown): value is string =>
  typeof value === 'string' && PRINTABLE_ASCII_1_TO_100.test(value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCentavos = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

const isLabelled = (value: unknown): boolean =>
  isRecord(value) &&
  isReference(value.provider) &&
  PROVIDER_MODES.includes(value.mode as string);

/** The terms an offer is for. */
export interface OfferedTerms {
  amountCentavos: number;
  tenorMonths: number;
  monthlyRateBp: number;
}

/**
 * Whether a quote is one lending can store: for the terms asked about, and
 * adding up. A total that is the principal plus the interest; as many
 * instalments as months; regular instalments and a last one that sum to
 * the total. Lending calculates none of these figures (ADR-001 R5); it
 * only checks that what it was given agrees with itself.
 *
 * A quote comes from outside lending, so nothing about its shape is
 * assumed. Returns a sentence saying what is wrong, or null.
 */
export function quoteDisagreement(
  quote: unknown,
  terms: OfferedTerms,
): string | null {
  if (!isRecord(quote)) return 'the quote is not a record';
  if (!isLabelled(quote.provider)) return 'the quote does not say who made it';
  if (
    quote.principalCentavos !== terms.amountCentavos ||
    quote.tenorMonths !== terms.tenorMonths ||
    quote.monthlyRateBp !== terms.monthlyRateBp
  ) {
    return 'the quote is for other terms';
  }
  const {
    interestCentavos,
    totalRepayableCentavos,
    instalments,
    regularInstalmentCentavos,
    lastInstalmentCentavos,
  } = quote;
  if (
    !isCentavos(interestCentavos) ||
    !isCentavos(totalRepayableCentavos) ||
    !isCentavos(regularInstalmentCentavos) ||
    !isCentavos(lastInstalmentCentavos) ||
    regularInstalmentCentavos === 0 ||
    lastInstalmentCentavos === 0
  ) {
    return 'an amount of the quote is not a whole number of centavos';
  }
  if (totalRepayableCentavos !== terms.amountCentavos + interestCentavos) {
    return 'the total to repay is not the principal plus the interest';
  }
  if (instalments !== terms.tenorMonths) {
    return 'there are not as many instalments as months';
  }
  // Whole centavos held exactly, so this is integer arithmetic.
  const summed =
    BigInt(regularInstalmentCentavos) * BigInt(terms.tenorMonths - 1) +
    BigInt(lastInstalmentCentavos);
  if (summed !== BigInt(totalRepayableCentavos)) {
    return 'the instalments do not sum to the total to repay';
  }
  return null;
}

/** A quote that passed quoteDisagreement. */
export const asQuote = (quote: unknown): LoanQuote => quote as LoanQuote;

/** Why an offer was not prepared. */
export type PreparationFailure =
  | {
      kind: 'NO_ANSWER';
      service: OfferService;
      reason: UnavailableReason;
    }
  | { kind: 'UNUSABLE'; service: OfferService }
  | { kind: 'NO_ACCOUNT' };

export type OfferService = 'CORE_BANKING' | 'CUSTOMER_PROFILE' | 'E_SIGNATURE';

const SERVICE_NAMES: Record<OfferService, string> = {
  CORE_BANKING: 'core banking service',
  CUSTOMER_PROFILE: 'customer profile service',
  E_SIGNATURE: 'e-signature service',
};

const REASON_WORDS: Record<UnavailableReason, string> = {
  OUTAGE: 'outage',
  TIMEOUT: 'timeout',
  ERROR: 'error',
};

/** The case-history sentence for an offer that could not be prepared. */
export function notPreparedSummary(failure: PreparationFailure): string {
  switch (failure.kind) {
    case 'NO_ANSWER':
      return `Offer not prepared: the ${SERVICE_NAMES[failure.service]} did not answer (${REASON_WORDS[failure.reason]}).`;
    case 'UNUSABLE':
      return `Offer not prepared: the ${SERVICE_NAMES[failure.service]} gave no usable answer.`;
    case 'NO_ACCOUNT':
      return 'Offer not prepared: the customer has no account on file.';
  }
}

/** The last four characters of an account's reference, as it is shown. */
export const accountEnding = (accountReference: string): string =>
  accountReference.slice(-4);

/**
 * What the e-signature service said of an agreement, read for an
 * acceptance. Lending never records an acceptance on a caller's word
 * (ADR-005 R9): the agreement is signed when this service says so, by the
 * customer the offer names.
 *
 * - `UNUSABLE`: not an answer lending can use (it names another envelope,
 *   or says "signed" without a signature reference or a time written as an
 *   instant in UTC). Treated as no answer.
 * - `NOT_SIGNED`: a usable answer, and the agreement is not signed by the
 *   offer's signer.
 * - `SIGNED`: signed by that customer, with the reference and the time.
 */
export type SignatureReading =
  | { state: 'UNUSABLE' }
  | { state: 'NOT_SIGNED' }
  | { state: 'SIGNED'; signatureReference: string; signedAt: string };

export function readSignature(
  envelope: Envelope,
  offer: { envelopeReference: string; signerReference: string },
): SignatureReading {
  if (envelope.envelopeReference !== offer.envelopeReference) {
    return { state: 'UNUSABLE' };
  }
  if (!envelope.signed) return { state: 'NOT_SIGNED' };
  if (
    !isReference(envelope.signatureReference) ||
    !isUtcInstant(envelope.signedAt)
  ) {
    return { state: 'UNUSABLE' };
  }
  if (envelope.signedByReference !== offer.signerReference) {
    return { state: 'NOT_SIGNED' };
  }
  return {
    state: 'SIGNED',
    signatureReference: envelope.signatureReference,
    signedAt: envelope.signedAt,
  };
}

// ---------------------------------------------------------- the checklist

export const CHECKLIST_LINES = [
  'APPROVAL',
  'OFFER_ACCEPTED',
  'AGREEMENT_SIGNED',
  'RECEIVING_ACCOUNT',
] as const;
export type ChecklistLineId = (typeof CHECKLIST_LINES)[number];

/** One line of the pre-booking checklist. */
export interface ChecklistLine {
  id: ChecklistLineId;
  /** What the line requires, in words. */
  label: string;
  met: boolean;
  /** Why it is met, or what it is waiting for. */
  detail: string;
  /** ISO 8601, UTC: when what the line requires happened. Null otherwise. */
  at: string | null;
}

/** The checklist as it stood at a moment, kept on the offer. */
export interface StoredChecklist {
  /** ISO 8601, UTC. */
  evaluatedAt: string;
  lines: ChecklistLine[];
}

const LABELS: Record<ChecklistLineId, string> = {
  APPROVAL: 'Approval complete',
  OFFER_ACCEPTED: 'Offer accepted by the borrower',
  AGREEMENT_SIGNED: 'Loan agreement signed',
  RECEIVING_ACCOUNT: 'Receiving account on file',
};

const NO_OFFER = 'No offer has been prepared.';

/** What the checklist looks at, of an offer. */
export interface OfferFacts {
  receivingAccountReference: string;
  acceptedAt: Date | null;
  signedAt: Date | null;
  signatureReference: string | null;
}

/**
 * The pre-booking checklist (PRD LND-BKG-001): approvals complete, the
 * offer accepted, the agreement signed, an account to pay into. Every line
 * is worked out from what lending has stored. Nobody ticks one, and there
 * is no way to set one.
 *
 * `approvedBy` is who approved: a person's name, or null when the policy
 * approved automatically, in which case `policyVersion` says which.
 */
export function checklistOf(
  approval: { approvedBy: string | null; policyVersion: string | null },
  offer: OfferFacts | null,
): ChecklistLine[] {
  const line = (
    id: ChecklistLineId,
    met: boolean,
    detail: string,
    at: Date | null = null,
  ): ChecklistLine => ({
    id,
    label: LABELS[id],
    met,
    detail,
    at: at ? at.toISOString() : null,
  });

  return [
    line(
      'APPROVAL',
      true,
      approval.approvedBy
        ? `Approved by ${approval.approvedBy}.`
        : `Approved automatically by policy ${approval.policyVersion ?? 'unknown'}.`,
    ),
    offer === null
      ? line('OFFER_ACCEPTED', false, NO_OFFER)
      : offer.acceptedAt
        ? line(
            'OFFER_ACCEPTED',
            true,
            'Accepted by the borrower.',
            offer.acceptedAt,
          )
        : line('OFFER_ACCEPTED', false, 'Waiting for the borrower to accept.'),
    offer === null
      ? line('AGREEMENT_SIGNED', false, NO_OFFER)
      : offer.signedAt && offer.signatureReference
        ? line(
            'AGREEMENT_SIGNED',
            true,
            `Signed: signature ${offer.signatureReference}.`,
            offer.signedAt,
          )
        : line('AGREEMENT_SIGNED', false, 'Waiting for the borrower to sign.'),
    offer === null
      ? line('RECEIVING_ACCOUNT', false, NO_OFFER)
      : line(
          'RECEIVING_ACCOUNT',
          true,
          `The funds go to the account ending ${accountEnding(offer.receivingAccountReference)}.`,
        ),
  ];
}

export const allMet = (lines: readonly ChecklistLine[]): boolean =>
  lines.every((line) => line.met);

/** The case-history sentence for a checklist that passed. */
export const CHECKLIST_PASSED_SUMMARY =
  'Pre-booking checklist passed: approval complete, offer accepted, agreement signed, receiving account on file.';

// ------------------------------------------------- who may do what, when

/** Whether a role may ask for an offer to be prepared at all. */
export const mayPrepareOffers = (role: Role): boolean =>
  role === 'LOAN_OPS' || role === 'LOAN_OPS_SUPERVISOR';

export type PrepareRefusal = 'NOT_FOUND' | 'WRONG_STATE';

/**
 * Why a request to prepare an offer is refused, or null. Loan operations
 * see an application from its approval onwards, so one not yet approved is
 * not found (404); one that already has an offer, or has moved on, is in
 * the wrong state (409). The role comes before both and is the route's.
 */
export function prepareRefusal(
  application: { status: ApplicationStatus } | null,
  hasOffer: boolean,
): PrepareRefusal | null {
  if (
    !application ||
    !(
      APPROVED_STATUSES.includes(application.status) ||
      SIGNED_STATUSES.includes(application.status)
    )
  ) {
    return 'NOT_FOUND';
  }
  if (hasOffer || !APPROVED_STATUSES.includes(application.status)) {
    return 'WRONG_STATE';
  }
  return null;
}

/** Whether an application states, to this user, that its offer can be prepared. */
export const canPrepareOffer = (
  role: Role,
  status: ApplicationStatus,
  hasOffer: boolean,
): boolean =>
  mayPrepareOffers(role) && prepareRefusal({ status }, hasOffer) === null;

export type AcceptanceStep =
  /** Nothing to do: the offer was accepted before. Answer as it stands. */
  | 'ALREADY_ACCEPTED'
  | 'NOT_FOUND'
  | 'WRONG_STATE'
  /** The offer awaits the borrower: ask the e-signature service. */
  | 'PROCEED';

/**
 * What an acceptance meets. A draft is staff's unfinished work and is not
 * there for the app (404). An offer accepted before is answered as it
 * stands, so that a repeat is safe. Anything but an approved application
 * whose offer awaits the borrower is in the wrong state (409).
 */
export function acceptanceStep(
  application: { status: ApplicationStatus } | null,
  offer: { acceptedAt: Date | null } | null,
): AcceptanceStep {
  if (!application || application.status === 'DRAFT') return 'NOT_FOUND';
  if (SIGNED_STATUSES.includes(application.status)) return 'ALREADY_ACCEPTED';
  if (!APPROVED_STATUSES.includes(application.status) || !offer) {
    return 'WRONG_STATE';
  }
  return offer.acceptedAt ? 'ALREADY_ACCEPTED' : 'PROCEED';
}

/** Which provider produced a part of an offer, and in which mode. */
export interface Labelled {
  provider: string;
  mode: ProviderMode;
}
