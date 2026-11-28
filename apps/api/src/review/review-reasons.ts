/**
 * Why a person's recommendation differs from the system's, or why a person
 * declines. One list serves both. A code is stable: tests, the console and
 * anything downstream may rely on it. The sentence beside it is for a
 * person, and is written into the case history as it stands here.
 */
export const REVIEW_REASONS = {
  'RV-INCOME-VERIFIED': 'Verified income supports different terms.',
  'RV-REPAYMENT-HISTORY': 'Repayment history with the bank supports it.',
  'RV-AFFORDABILITY': 'Repayment capacity is weaker than the figures show.',
  'RV-UNVERIFIED': 'Information given could not be verified.',
  'RV-NEW-INFORMATION': 'Information the automated decision did not have.',
  'RV-OTHER': 'Other, explained in the note.',
} as const;

export type ReviewReasonCode = keyof typeof REVIEW_REASONS;

/** In the order they are listed to a person. */
export const REVIEW_REASON_CODES = Object.keys(
  REVIEW_REASONS,
) as ReviewReasonCode[];

export interface ReviewReason {
  code: ReviewReasonCode;
  text: string;
}

export const reviewReason = (code: ReviewReasonCode): ReviewReason => ({
  code,
  text: REVIEW_REASONS[code],
});

/** The whole list, as the API returns it. */
export const reviewReasons = (): ReviewReason[] =>
  REVIEW_REASON_CODES.map(reviewReason);
