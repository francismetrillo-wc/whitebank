import type { Recommendation, Review } from "@/lib/review";

/**
 * Recommendations and review states as the API returns them, for the
 * console's unit tests. The figures are the ones the API's own tests
 * assert; nothing here is computed.
 */

const paolo = { id: "paolo-id", fullName: "Paolo Tan" };
const rina = { id: "rina-id", fullName: "Rina Aquino" };
const ben = { id: "ben-id", fullName: "Ben Castro" };

/** Joel Reyes at ₱120,000.00 over 36 months: a counter-offer and an override, awaiting an approver. */
export const joelCounterOffer: Recommendation = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  sequence: 1,
  outcome: "APPROVE",
  amountCentavos: 12_000_000,
  tenorMonths: 36,
  counterOffer: true,
  override: true,
  reason: {
    code: "RV-INCOME-VERIFIED",
    text: "Verified income supports different terms.",
  },
  rationale: "Six months of payslips show a steady income.",
  recommendedBy: paolo,
  recommendedAt: "2026-12-01T02:00:00.000Z",
  escalatedBy: null,
  escalatedAt: null,
  resolution: null,
  resolvedBy: null,
  resolvedAt: null,
  resolutionReason: null,
  resolutionNote: null,
};

/** Nico Villareal as applied for: neither a counter-offer nor an override. */
export const nicoAsAppliedFor: Recommendation = {
  ...joelCounterOffer,
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  amountCentavos: 25_000_000,
  tenorMonths: 24,
  counterOffer: false,
  override: false,
  reason: null,
  rationale: null,
};

/** A recommendation to decline. */
export const joelDecline: Recommendation = {
  ...joelCounterOffer,
  outcome: "DECLINE",
  amountCentavos: null,
  tenorMonths: null,
  counterOffer: false,
  reason: {
    code: "RV-UNVERIFIED",
    text: "Information given could not be verified.",
  },
  rationale: "The employer could not be reached.",
};

/** Rafael Gomez at ₱300,000.00, escalated by Ben Castro and approved by Rina Aquino. */
export const rafaelEscalatedAndApproved: Recommendation = {
  ...nicoAsAppliedFor,
  amountCentavos: 30_000_000,
  tenorMonths: 36,
  counterOffer: true,
  escalatedBy: ben,
  escalatedAt: "2026-12-01T03:00:00.000Z",
  resolution: "APPROVED",
  resolvedBy: rina,
  resolvedAt: "2026-12-01T04:00:00.000Z",
};

export const NO_REVIEW: Review = { actions: [], blocked: null, authority: null };

/** A loan officer on a referral. */
export const officerMayRecommend: Review = {
  ...NO_REVIEW,
  actions: ["RECOMMEND"],
};

/** Rina Aquino on Joel Reyes's ₱120,000.00. */
export const withinAuthority: Review = {
  actions: ["APPROVE", "DECLINE", "RETURN"],
  blocked: null,
  authority: { amountCentavos: 12_000_000, limitCentavos: 100_000_000 },
};

/** Ben Castro on Rafael Gomez's ₱300,000.00, before he escalates it. */
export const aboveAuthority: Review = {
  actions: ["ESCALATE", "RETURN"],
  blocked: "ABOVE_AUTHORITY",
  authority: { amountCentavos: 30_000_000, limitCentavos: 25_000_000 },
};

/** The same, once he has. */
export const aboveAuthorityEscalated: Review = {
  ...aboveAuthority,
  actions: ["RETURN"],
};

/** The maker of the recommendation. */
export const ownRecommendation: Review = {
  actions: [],
  blocked: "OWN_RECOMMENDATION",
  authority: { amountCentavos: 12_000_000, limitCentavos: 100_000_000 },
};
