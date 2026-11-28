import { formatCentavos } from '../common/centavos';
import { formatRateBp } from '../common/rates';
import type { BookedTerms, FailedService, FailureKind } from './booking-rules';

/**
 * The sentences the case history carries for each act of a booking. Pure
 * functions, so each has a test giving its exact words.
 */

export const submittedSummary = (terms: BookedTerms): string =>
  `Submitted for booking: ${formatCentavos(terms.amountCentavos)} over ${terms.tenorMonths} months at ${formatRateBp(terms.monthlyRateBp)} a month.`;

export const checkedSummary = (madeBy: string): string =>
  `Checked the booking submitted by ${madeBy}.`;

export const RETRIED_SUMMARY = 'Asked for the booking to be tried again.';

/**
 * A loan booked. In edition 2.0 the release names the borrower's account
 * the funds went to, by its last four characters; in edition 1.0 there is
 * none, and the sentence is as it always was.
 */
export const bookedSummary = (loan: {
  accountReference: string;
  instalments: number;
  totalRepayableCentavos: number;
  disbursedCentavos: number;
  receivingAccountReference?: string | null;
}): string =>
  `Booked: loan account ${loan.accountReference}, ${loan.instalments} instalments, ${formatCentavos(loan.totalRepayableCentavos)} to repay. Disbursed ${formatCentavos(loan.disbursedCentavos)}${
    loan.receivingAccountReference
      ? ` to the account ending ${loan.receivingAccountReference.slice(-4)}`
      : ''
  }.`;

/** A service in the middle of a sentence. */
export const SERVICE_NAMES: Record<FailedService, string> = {
  CORE_BANKING: 'core banking',
  DISBURSEMENT: 'the disbursement service',
};

/** Whose answer has to be corrected, as the end of a sentence. */
const SERVICE_ANSWERS: Record<FailedService, string> = {
  CORE_BANKING: "core banking's answer",
  DISBURSEMENT: "the disbursement service's answer",
};

/**
 * Why a booking could not be completed, and what a retry will do.
 *
 * A service that did not answer can simply be asked again: the same request
 * goes out with the same key, so nothing can be opened or released twice.
 * A service whose answer did not agree will give the same answer to the
 * same key, so the sentence does not promise that a retry will help.
 *
 * "No loan has been recorded" is about lending. After a timeout an account
 * may exist at the core; the sentence does not say otherwise.
 */
export function failedSummary(
  service: FailedService,
  kind: FailureKind,
): string {
  const name = SERVICE_NAMES[service];
  if (kind === 'NO_ANSWER') {
    return `The booking could not be completed: ${name} did not answer. No loan has been recorded. It can be retried safely: the same request is sent again.`;
  }
  // The core is asked before the funds are: when its answer does not agree,
  // the disbursement service has not been asked.
  const noFunds =
    service === 'CORE_BANKING' ? ', so no funds were requested' : '';
  return `The booking could not be completed: the answer from ${name} did not agree with the booking${noFunds}. No loan has been recorded. A retry sends the same request again; ${SERVICE_ANSWERS[service]} has to be corrected first.`;
}
