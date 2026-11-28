import { bookedTermsText } from "./bookings";
import { formatCentavos, formatDateTime } from "./format";

/**
 * The offer made to the borrower, the documents of a case and the
 * pre-booking checklist, as the console sees them in edition 2.0. These
 * shapes are the console's copy of what the API returns (kept in step with
 * apps/api/src/offers/offer.views.ts and offer-rules.ts). In edition 1.0
 * an application carries none of them, and the console shows none.
 *
 * Nothing here decides anything or calculates anything: every amount is
 * the one the API returned, and what may be done is what the API stated
 * (ADR-001 R5, ADR-002 R4).
 */

export interface ProviderLabel {
  provider: string;
  mode: string;
}

export interface Offer {
  state: "AWAITING_BORROWER" | "ACCEPTED";
  amountCentavos: number;
  tenorMonths: number;
  monthlyRateBp: number;
  cost: {
    interestCentavos: number;
    totalRepayableCentavos: number;
    instalments: number;
    regularInstalmentCentavos: number;
    lastInstalmentCentavos: number;
    provider: ProviderLabel;
  };
  receivingAccount: { accountReference: string; provider: ProviderLabel };
  agreement: {
    envelopeReference: string;
    signerName: string;
    signatureReference: string | null;
    signedAt: string | null;
    provider: ProviderLabel;
  };
  preparedAt: string;
  acceptedAt: string | null;
}

export interface CaseDocument {
  kind: string;
  title: string;
  state: "SENT_FOR_SIGNATURE" | "SIGNED";
  envelopeReference: string;
  signatureReference: string | null;
  signedAt: string | null;
  hasFile: boolean;
  provider: ProviderLabel;
}

export interface ChecklistLine {
  id: string;
  label: string;
  met: boolean;
  detail: string;
  at: string | null;
}

/** The last four characters of an account's reference, as it is shown. */
export const accountEnding = (accountReference: string): string =>
  accountReference.slice(-4);

/**
 * What the loan costs, in words. The instalments are named as they are:
 * all the same, or all but the last, which takes what remains.
 */
export function costText(cost: Offer["cost"]): string {
  const total = formatCentavos(cost.totalRepayableCentavos);
  const regular = formatCentavos(cost.regularInstalmentCentavos);
  if (cost.lastInstalmentCentavos === cost.regularInstalmentCentavos) {
    return `${total} to repay in ${cost.instalments} instalments of ${regular}`;
  }
  return `${total} to repay in ${cost.instalments - 1} instalments of ${regular} and a last one of ${formatCentavos(cost.lastInstalmentCentavos)}`;
}

/** An offer as the page shows it: every part already in words. */
export function describeOffer(offer: Offer): {
  state: string;
  terms: string;
  cost: string;
  interest: string;
  account: string;
  agreement: string;
  prepared: string;
} {
  const signed = offer.agreement.signedAt && offer.agreement.signatureReference;
  return {
    state:
      offer.state === "ACCEPTED"
        ? "Accepted and signed by the borrower"
        : "Sent to the borrower, awaiting acceptance",
    terms: bookedTermsText(offer),
    cost: costText(offer.cost),
    interest: formatCentavos(offer.cost.interestCentavos),
    account: `Savings account ending ${accountEnding(offer.receivingAccount.accountReference)}`,
    agreement: signed
      ? `Signed by ${offer.agreement.signerName} on ${formatDateTime(offer.agreement.signedAt!)}, signature ${offer.agreement.signatureReference}`
      : `Sent to ${offer.agreement.signerName} for signature, envelope ${offer.agreement.envelopeReference}`,
    prepared: `Prepared on ${formatDateTime(offer.preparedAt)}`,
  };
}

/** A document as the page lists it. There is never a file to open. */
export function describeDocument(document: CaseDocument): {
  title: string;
  state: string;
  reference: string;
  file: string;
} {
  return {
    title: document.title,
    state:
      document.state === "SIGNED" && document.signedAt
        ? `Signed on ${formatDateTime(document.signedAt)}`
        : "Sent for signature",
    reference:
      document.state === "SIGNED" && document.signatureReference
        ? `Envelope ${document.envelopeReference}, signature ${document.signatureReference}`
        : `Envelope ${document.envelopeReference}`,
    file: "No file is kept: the document is a record at the simulated e-signature service.",
  };
}

/** How many lines of a checklist are met, in words. */
export function checklistSummary(lines: ChecklistLine[]): string {
  const met = lines.filter((line) => line.met).length;
  return met === lines.length
    ? `All ${lines.length} lines are met. The application can be submitted for booking.`
    : `${met} of ${lines.length} lines are met. The application cannot be booked yet.`;
}

/**
 * What an approved application is waiting for, when no offer is in hand or
 * the borrower has yet to answer. Null when it waits for nothing of the
 * kind.
 */
export function offerWaitingText(application: {
  status: string;
  offer?: Offer | null;
  offerNotPrepared?: string | null;
}): string | null {
  if (
    application.status !== "AUTO_APPROVED" &&
    application.status !== "APPROVED"
  ) {
    return null;
  }
  if (application.offer === undefined) return null;
  if (application.offer === null) {
    return application.offerNotPrepared
      ? `${application.offerNotPrepared} The application stays approved, and the offer can be prepared again.`
      : "This application is approved, and no offer has been prepared for the borrower yet.";
  }
  return application.offer.state === "AWAITING_BORROWER"
    ? "This application is waiting for the borrower to accept the offer and sign the agreement. It cannot be booked until then."
    : null;
}

export const OFFER_PROBLEMS = ["refused", "failed", "unreachable"] as const;
export type OfferProblem = (typeof OFFER_PROBLEMS)[number];

/** What the page says after a request to prepare the offer did not go through. */
export function offerNotice(
  result: string | undefined,
): { tone: "bad"; text: string } | null {
  switch (result) {
    case "refused":
      return {
        tone: "bad",
        text: "The offer was not prepared by this request: the application already has an offer, or is past the point of one. This page shows the application as it is now.",
      };
    case "failed":
      return {
        tone: "bad",
        text: "The lending service failed while preparing the offer. This page shows the application as it is now.",
      };
    case "unreachable":
      return {
        tone: "bad",
        text: "The lending service could not be reached, so the offer was not prepared. Try again.",
      };
    default:
      return null;
  }
}
