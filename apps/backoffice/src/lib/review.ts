import { monthlyRateText } from "./decisions";
import { formatCentavos, formatDateTime } from "./format";

/**
 * The review of a referral as the console sees it. These shapes are the
 * console's copy of what the API returns (kept in step with
 * apps/api/src/review/review.types.ts). No server-only code here: the
 * forms use some of this in the browser.
 *
 * The console shows what the API allows and sends what the user chose. It
 * decides nothing: whether terms are allowed, whether a recommendation is
 * an override, and who may act are all the API's (ADR-002).
 */

export type RecommendationOutcome = "APPROVE" | "DECLINE";
export type ReviewAction =
  "RECOMMEND" | "APPROVE" | "DECLINE" | "RETURN" | "ESCALATE";
export type Resolution = "APPROVED" | "DECLINED" | "RETURNED";

export interface ReviewReason {
  code: string;
  text: string;
}

interface StaffName {
  id: string;
  fullName: string;
}

export interface Recommendation {
  id: string;
  sequence: number;
  outcome: RecommendationOutcome;
  amountCentavos: number | null;
  tenorMonths: number | null;
  counterOffer: boolean;
  override: boolean;
  reason: ReviewReason | null;
  rationale: string | null;
  recommendedBy: StaffName;
  recommendedAt: string;
  escalatedBy: StaffName | null;
  escalatedAt: string | null;
  resolution: Resolution | null;
  resolvedBy: StaffName | null;
  resolvedAt: string | null;
  resolutionReason: ReviewReason | null;
  resolutionNote: string | null;
}

export interface ApprovedTerms {
  amountCentavos: number;
  tenorMonths: number;
  monthlyRateBp: number;
  grade: string;
}

/** What the signed-in user may do about the review, as the API states it. */
export interface Review {
  actions: ReviewAction[];
  blocked: "OWN_RECOMMENDATION" | "ABOVE_AUTHORITY" | null;
  authority: { amountCentavos: number; limitCentavos: number } | null;
}

/** One line of the approvals list. */
export interface ApprovalItem {
  id: string;
  reference: string;
  status: string;
  applicant: { fullName: string };
  product: { name: string };
  recommendation: {
    sequence: number;
    outcome: RecommendationOutcome;
    amountCentavos: number | null;
    tenorMonths: number | null;
    counterOffer: boolean;
    override: boolean;
    recommendedBy: StaffName;
    recommendedAt: string;
  };
  amountAtStakeCentavos: number;
  withinAuthority: boolean;
  ownRecommendation: boolean;
}

/** "₱120,000.00 over 36 months". */
export function termsText(terms: {
  amountCentavos: number;
  tenorMonths: number;
}): string {
  return `${formatCentavos(terms.amountCentavos)} over ${terms.tenorMonths} months`;
}

/** What a recommendation asks for, in a few words. */
export function recommendedText(recommendation: {
  outcome: string;
  amountCentavos: number | null;
  tenorMonths: number | null;
}): string {
  return recommendation.amountCentavos !== null &&
    recommendation.tenorMonths !== null
    ? `Approval at ${termsText({ amountCentavos: recommendation.amountCentavos, tenorMonths: recommendation.tenorMonths })}`
    : "Decline";
}

/** "₱120,000.00 over 36 months at 1.60% a month (grade C)". */
export function approvedTermsText(terms: ApprovedTerms): string {
  return `${termsText(terms)} at ${monthlyRateText(terms.monthlyRateBp)} (grade ${terms.grade})`;
}

/** A recommendation as the page shows it: every part already in words. */
export interface RecommendationDescription {
  title: string;
  what: string;
  /** "Counter-offer", "Override": what a reviewer should notice. */
  marks: string[];
  reason: string | null;
  rationale: string | null;
  made: string;
  /** Who escalated it, when it was. */
  escalated: string | null;
  /** How it ended, or that it awaits an approver. */
  ending: string;
  /** The approver's own words, for a decline or a return. */
  endingWords: string | null;
}

const ENDINGS: Record<Resolution, string> = {
  APPROVED: "Approved",
  DECLINED: "Declined",
  RETURNED: "Returned to the loan officer",
};

export function describeRecommendation(
  recommendation: Recommendation,
): RecommendationDescription {
  const ended =
    recommendation.resolution &&
    recommendation.resolvedBy &&
    recommendation.resolvedAt
      ? `${ENDINGS[recommendation.resolution] ?? recommendation.resolution} by ${recommendation.resolvedBy.fullName} on ${formatDateTime(recommendation.resolvedAt)}.`
      : null;
  const words = [
    recommendation.resolutionReason
      ? `Reason: ${recommendation.resolutionReason.text}`
      : null,
    recommendation.resolutionNote
      ? `Note: ${recommendation.resolutionNote}`
      : null,
  ].filter((part): part is string => part !== null);

  return {
    title: `Recommendation ${recommendation.sequence}`,
    what: recommendedText(recommendation),
    marks: [
      ...(recommendation.counterOffer ? ["Counter-offer"] : []),
      ...(recommendation.override ? ["Override"] : []),
    ],
    reason: recommendation.reason?.text ?? null,
    rationale: recommendation.rationale,
    made: `Made by ${recommendation.recommendedBy.fullName} on ${formatDateTime(recommendation.recommendedAt)}.`,
    escalated:
      recommendation.escalatedBy && recommendation.escalatedAt
        ? `Escalated by ${recommendation.escalatedBy.fullName} on ${formatDateTime(recommendation.escalatedAt)}.`
        : null,
    ending: ended ?? "Awaiting an approver.",
    endingWords: words.length > 0 ? words.join(" ") : null,
  };
}

/** The approver's acts, and the address and the words of each. */
export const APPROVER_ACTS = ["approve", "decline", "return", "escalate"] as const;
export type ApproverAct = (typeof APPROVER_ACTS)[number];

export function isApproverAct(value: string): value is ApproverAct {
  return (APPROVER_ACTS as readonly string[]).includes(value);
}

const ACT_OF: Record<Exclude<ReviewAction, "RECOMMEND">, ApproverAct> = {
  APPROVE: "approve",
  DECLINE: "decline",
  RETURN: "return",
  ESCALATE: "escalate",
};
const ACTION_OF: Record<ApproverAct, ReviewAction> = {
  approve: "APPROVE",
  decline: "DECLINE",
  return: "RETURN",
  escalate: "ESCALATE",
};

export const actionOf = (act: ApproverAct): ReviewAction => ACTION_OF[act];

export interface ActWords {
  /** On the button that opens the act's page. */
  label: string;
  /** The heading of the act's page, ending in a question mark. */
  question: (reference: string) => string;
  /** What will happen, said before it does. */
  consequence: string;
  /** On the one button that does it. */
  confirm: string;
  pending: string;
}

export const ACT_WORDS: Record<ApproverAct, ActWords> = {
  approve: {
    label: "Approve",
    question: (reference) => `Approve ${reference}?`,
    consequence:
      "The application is approved at the recommended terms and goes to loan operations for booking. This cannot be undone.",
    confirm: "Confirm and approve",
    pending: "Approving…",
  },
  decline: {
    label: "Decline",
    question: (reference) => `Decline ${reference}?`,
    consequence:
      "The application is declined, with your reason and your note in its history. This cannot be undone.",
    confirm: "Confirm and decline",
    pending: "Declining…",
  },
  return: {
    label: "Return to the loan officer",
    question: (reference) => `Return ${reference} to the loan officer?`,
    consequence:
      "The application goes back to the loan officer with your note. Nothing is approved or declined, and the officer can recommend again.",
    confirm: "Confirm and return",
    pending: "Returning…",
  },
  escalate: {
    label: "Escalate",
    question: (reference) => `Escalate ${reference}?`,
    consequence:
      "The application is passed to an approver whose authority covers the amount. You will no longer be able to escalate it.",
    confirm: "Confirm and escalate",
    pending: "Escalating…",
  },
};

/** The links the application page offers for a review, from what the API allows. */
export function reviewLinks(
  applicationId: string,
  review: Review,
): { href: string; label: string; primary: boolean }[] {
  const base = `/applications/${applicationId}`;
  return review.actions.map((action) =>
    action === "RECOMMEND"
      ? { href: `${base}/recommend`, label: "Recommend", primary: true }
      : {
          href: `${base}/review/${ACT_OF[action]}`,
          label: ACT_WORDS[ACT_OF[action]].label,
          primary: action === "APPROVE" || action === "ESCALATE",
        },
  );
}

/** "₱300,000.00 against your authority of ₱250,000.00", for an approver. */
export function authorityText(review: Review): string | null {
  return review.authority
    ? `${formatCentavos(review.authority.amountCentavos)} against your authority of ${formatCentavos(review.authority.limitCentavos)}.`
    : null;
}

/** Why an approver is not offered a decision, in a sentence. */
export function blockedText(review: Review): string | null {
  if (review.blocked === "OWN_RECOMMENDATION") {
    return "You made this recommendation, so someone else has to act on it.";
  }
  if (review.blocked === "ABOVE_AUTHORITY" && review.authority) {
    const amounts = `${formatCentavos(review.authority.amountCentavos)} is above your authority of ${formatCentavos(review.authority.limitCentavos)}.`;
    return review.actions.includes("ESCALATE")
      ? `${amounts} You can escalate it, or return it to the loan officer.`
      : `${amounts} It has been escalated. You can still return it to the loan officer.`;
  }
  return null;
}

/**
 * Why an act did not go through, as the page's address carries it. As for
 * decisions, there is no "it worked": an address must never be able to say
 * that something was done. After an act the page shows the application,
 * read again.
 */
export const REVIEW_PROBLEMS = [
  "changed",
  "above-authority",
  "own-recommendation",
  "not-permitted",
  "failed",
  "unreachable",
] as const;
export type ReviewProblem = (typeof REVIEW_PROBLEMS)[number];

export function reviewNotice(
  problem: string | undefined,
): { tone: "bad"; text: string } | null {
  switch (problem) {
    case "changed":
      return {
        tone: "bad",
        text: "The action could not be taken because the application has changed. This page shows it as it is now.",
      };
    case "above-authority":
      return {
        tone: "bad",
        text: "The action was refused: the amount is above your authority. This page shows what you can do.",
      };
    case "own-recommendation":
      return {
        tone: "bad",
        text: "The action was refused: you made this recommendation, so someone else has to act on it.",
      };
    case "not-permitted":
      return {
        tone: "bad",
        text: "The action was refused: your role cannot do this.",
      };
    case "failed":
      return {
        tone: "bad",
        text: "The lending service failed while taking the action. This page shows the application as it is now.",
      };
    case "unreachable":
      return {
        tone: "bad",
        text: "The lending service did not answer, so it is not known whether the action was taken. This page shows the application as it is now.",
      };
    default:
      return null;
  }
}

/** Which of those a refusal from the API is. */
export function reviewProblemOf(problem: {
  status: number;
  type: string;
}): ReviewProblem {
  switch (problem.type) {
    case "/problems/wrong-state":
      return "changed";
    case "/problems/above-authority":
      return "above-authority";
    case "/problems/maker-checker":
      return "own-recommendation";
    case "/problems/not-permitted":
      return "not-permitted";
    default:
      return problem.status >= 500 ? "failed" : "changed";
  }
}

/** One line of the approvals list, in words. */
export function describeApproval(item: ApprovalItem): {
  recommended: string;
  marks: string[];
  by: string;
  waitingSince: string;
  /** What this approver can do about it, at a glance. */
  standing: string;
} {
  return {
    recommended: recommendedText(item.recommendation),
    marks: [
      ...(item.recommendation.counterOffer ? ["Counter-offer"] : []),
      ...(item.recommendation.override ? ["Override"] : []),
      ...(item.status === "ESCALATED" ? ["Escalated"] : []),
    ],
    by: item.recommendation.recommendedBy.fullName,
    waitingSince: formatDateTime(item.recommendation.recommendedAt),
    standing: item.ownRecommendation
      ? "Your own recommendation"
      : item.withinAuthority
        ? "Within your authority"
        : "Above your authority",
  };
}
