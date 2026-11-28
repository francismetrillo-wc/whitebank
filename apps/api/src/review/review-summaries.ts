import { formatCentavos } from '../common/centavos';
import { formatRateBp } from '../common/rates';
import type { Terms } from './review-rules';

/**
 * The sentences the case history carries for each act of a review. Pure
 * functions, so each has a test giving its exact words.
 */

export const termsText = (terms: Terms): string =>
  `${formatCentavos(terms.amountCentavos)} over ${terms.tenorMonths} months`;

export function recommendationSummary(recommendation: {
  /** Null for a recommendation to decline. */
  terms: Terms | null;
  appliedFor: Terms;
  /** What the decision recommended. Null when it recommended no terms. */
  system: Terms | null;
  counterOffer: boolean;
  override: boolean;
  reasonText: string | null;
  rationale: string | null;
}): string {
  const { terms, appliedFor, system } = recommendation;
  const parts: string[] = [];

  if (terms === null) {
    parts.push('Recommended that the application be declined.');
  } else if (recommendation.counterOffer) {
    parts.push(
      `Recommended approval of ${termsText(terms)}, a counter-offer to the ${termsText(appliedFor)} applied for.`,
    );
  } else {
    parts.push(`Recommended approval of ${termsText(terms)}, as applied for.`);
  }

  if (recommendation.override) {
    parts.push(
      system === null
        ? 'The system recommended no terms.'
        : `This differs from the system's recommendation of ${termsText(system)}.`,
    );
  }
  if (recommendation.reasonText) {
    parts.push(`Reason: ${recommendation.reasonText}`);
  }
  if (recommendation.rationale) {
    parts.push(`Rationale: ${recommendation.rationale}`);
  }
  return parts.join(' ');
}

export const approvedSummary = (approval: {
  terms: Terms;
  monthlyRateBp: number;
  grade: string;
  authorityLimitCentavos: number;
  recommendedBy: string;
}): string =>
  `Approved ${termsText(approval.terms)} at ${formatRateBp(approval.monthlyRateBp)} a month (grade ${approval.grade}), within an authority of ${formatCentavos(approval.authorityLimitCentavos)}. Recommended by ${approval.recommendedBy}.`;

export const declinedSummary = (reasonText: string, note: string): string =>
  `Declined the application. Reason: ${reasonText} Note: ${note}`;

export const returnedSummary = (note: string): string =>
  `Returned the application to the loan officer. Note: ${note}`;

export const escalatedSummary = (
  amountCentavos: number,
  authorityLimitCentavos: number,
): string =>
  `Escalated the application: ${formatCentavos(amountCentavos)} is above an authority of ${formatCentavos(authorityLimitCentavos)}.`;
