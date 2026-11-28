/**
 * Why an application was declined or referred. A code is stable: tests, the
 * console and anything downstream may rely on it. The sentence beside it is
 * for a person.
 *
 * The order here is the order in which codes are listed on a decision:
 * knockouts, the score decline, services that did not answer, triggers, and
 * last the referral band.
 *
 * The sentences are part of what a policy returns, so they are part of the
 * policy version (ADR-003 R3). A stored decision carries its own sentences,
 * and a replay compares the whole result: rewording a sentence here would
 * make the replay of every earlier record differ. A new wording belongs to
 * a new policy version, beside this one.
 */
export const REASONS = {
  'K-AGE': "The applicant's age is outside 21 to 65.",
  'K-SANCTIONS': 'Sanctions or watchlist match.',
  'K-DEFAULT': 'Existing default on the credit bureau file.',
  'K-DTI': 'Debt to income is above 50%.',
  'D-SCORE': 'The score is below 600.',
  'R-BUREAU-UNAVAILABLE': 'The credit bureau did not answer.',
  'R-SCREENING-UNAVAILABLE': 'The screening service did not answer.',
  'R-IDENTITY-UNVERIFIED': "The applicant's identity is not verified.",
  'R-THIN-FILE': 'Thin credit bureau file.',
  'R-DTI': 'Debt to income is above 40%.',
  'R-AMOUNT': 'The amount is above the automatic approval limit.',
  'R-SCORE-BAND': 'The score is in the referral band, 600 to 699.',
} as const;

export type ReasonCode = keyof typeof REASONS;

export const REASON_CODES = Object.keys(REASONS) as ReasonCode[];

export const reason = (code: ReasonCode) => ({ code, text: REASONS[code] });
