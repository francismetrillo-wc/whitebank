import { describe, expect, it } from "vitest";
import {
  aboveAuthority,
  aboveAuthorityEscalated,
  joelCounterOffer,
  joelDecline,
  nicoAsAppliedFor,
  NO_REVIEW,
  officerMayRecommend,
  ownRecommendation,
  rafaelEscalatedAndApproved,
  withinAuthority,
} from "@/test-support/review";
import {
  ACT_WORDS,
  actionOf,
  APPROVER_ACTS,
  type ApprovalItem,
  approvedTermsText,
  authorityText,
  blockedText,
  describeApproval,
  describeRecommendation,
  isApproverAct,
  recommendedText,
  reviewLinks,
  reviewNotice,
  reviewProblemOf,
  termsText,
} from "./review";

/** Spec: openspec/specs/referral-review/spec.md, the two console requirements. */

const APP = "a7a3e776-f516-411b-afbb-c3db348cadc2";

describe("terms in words", () => {
  it("writes an amount and a tenor", () => {
    expect(termsText({ amountCentavos: 12_000_000, tenorMonths: 36 })).toBe(
      "₱120,000.00 over 36 months",
    );
  });

  it("writes what a recommendation asks for", () => {
    expect(recommendedText(joelCounterOffer)).toBe(
      "Approval at ₱120,000.00 over 36 months",
    );
    expect(recommendedText(joelDecline)).toBe("Decline");
  });

  /** Scenario: Approving in the console ("with the approved terms"). */
  it("writes approved terms with the price", () => {
    expect(
      approvedTermsText({
        amountCentavos: 12_000_000,
        tenorMonths: 36,
        monthlyRateBp: 160,
        grade: "C",
      }),
    ).toBe("₱120,000.00 over 36 months at 1.60% a month (grade C)");
  });
});

describe("describeRecommendation", () => {
  /** Scenario: Recommending a counter-offer in the console. */
  it("describes a counter-offer that is an override, with its reason and rationale", () => {
    const described = describeRecommendation(joelCounterOffer);

    expect(described).toMatchObject({
      title: "Recommendation 1",
      what: "Approval at ₱120,000.00 over 36 months",
      marks: ["Counter-offer", "Override"],
      reason: "Verified income supports different terms.",
      rationale: "Six months of payslips show a steady income.",
      escalated: null,
      ending: "Awaiting an approver.",
      endingWords: null,
    });
    // 02:00 UTC is 10:00 in the morning in the Philippines.
    expect(described.made).toMatch(
      /^Made by Paolo Tan on Dec 1, 2026, 10:00:00\sAM\.$/,
    );
  });

  it("marks nothing on a recommendation as applied for", () => {
    expect(describeRecommendation(nicoAsAppliedFor)).toMatchObject({
      marks: [],
      reason: null,
      rationale: null,
    });
  });

  it("calls a recommendation to decline an override and not a counter-offer", () => {
    expect(describeRecommendation(joelDecline)).toMatchObject({
      what: "Decline",
      marks: ["Override"],
    });
  });

  it("says who escalated it and who approved it, each with the time", () => {
    const described = describeRecommendation(rafaelEscalatedAndApproved);

    expect(described.escalated).toMatch(
      /^Escalated by Ben Castro on Dec 1, 2026, 11:00:00\sAM\.$/,
    );
    expect(described.ending).toMatch(
      /^Approved by Rina Aquino on Dec 1, 2026, 12:00:00\sPM\.$/,
    );
  });

  /** Scenario: Returning in the console. */
  it("says a recommendation was returned, with the approver's note", () => {
    const described = describeRecommendation({
      ...joelCounterOffer,
      resolution: "RETURNED",
      resolvedBy: { id: "rina-id", fullName: "Rina Aquino" },
      resolvedAt: "2026-12-01T03:00:00.000Z",
      resolutionNote: "Please confirm the employment date.",
    });

    expect(described.ending).toContain(
      "Returned to the loan officer by Rina Aquino",
    );
    expect(described.endingWords).toBe(
      "Note: Please confirm the employment date.",
    );
  });

  it("says a recommendation was declined, with the approver's reason and note", () => {
    const described = describeRecommendation({
      ...joelCounterOffer,
      resolution: "DECLINED",
      resolvedBy: { id: "rina-id", fullName: "Rina Aquino" },
      resolvedAt: "2026-12-01T03:00:00.000Z",
      resolutionReason: {
        code: "RV-AFFORDABILITY",
        text: "Repayment capacity is weaker than the figures show.",
      },
      resolutionNote: "Obligations were understated.",
    });

    expect(described.ending).toContain("Declined by Rina Aquino");
    expect(described.endingWords).toBe(
      "Reason: Repayment capacity is weaker than the figures show. Note: Obligations were understated.",
    );
  });
});

describe("reviewLinks", () => {
  /** Scenario: Recommending a counter-offer in the console. */
  it("offers a loan officer Recommend, leading to the recommendation page", () => {
    expect(reviewLinks(APP, officerMayRecommend)).toEqual([
      {
        href: `/applications/${APP}/recommend`,
        label: "Recommend",
        primary: true,
      },
    ]);
  });

  /** Scenario: Nothing to recommend on. */
  it("offers nothing when the API allows nothing", () => {
    expect(reviewLinks(APP, NO_REVIEW)).toEqual([]);
    expect(reviewLinks(APP, ownRecommendation)).toEqual([]);
  });

  /** Scenario: Approving in the console. */
  it("offers an approver within authority Approve, Decline and Return, each on its own page", () => {
    expect(reviewLinks(APP, withinAuthority)).toEqual([
      {
        href: `/applications/${APP}/review/approve`,
        label: "Approve",
        primary: true,
      },
      {
        href: `/applications/${APP}/review/decline`,
        label: "Decline",
        primary: false,
      },
      {
        href: `/applications/${APP}/review/return`,
        label: "Return to the loan officer",
        primary: false,
      },
    ]);
  });

  /** Scenario: Above authority in the console. */
  it("offers an approver above authority Escalate and Return, and not Approve or Decline", () => {
    const labels = reviewLinks(APP, aboveAuthority).map((link) => link.label);

    expect(labels).toEqual(["Escalate", "Return to the loan officer"]);
    expect(
      reviewLinks(APP, aboveAuthorityEscalated).map((link) => link.label),
    ).toEqual(["Return to the loan officer"]);
  });

  it("only ever offers what the API listed", () => {
    for (const review of [
      officerMayRecommend,
      withinAuthority,
      aboveAuthority,
      aboveAuthorityEscalated,
      ownRecommendation,
      NO_REVIEW,
    ]) {
      expect(reviewLinks(APP, review)).toHaveLength(review.actions.length);
    }
  });
});

describe("what an approver is told about their authority", () => {
  it("states the amount against the limit", () => {
    expect(authorityText(withinAuthority)).toBe(
      "₱120,000.00 against your authority of ₱1,000,000.00.",
    );
    expect(authorityText(officerMayRecommend)).toBeNull();
  });

  /** Scenario: Above authority in the console. */
  it("says the amount is above the limit, and what can still be done", () => {
    expect(blockedText(aboveAuthority)).toBe(
      "₱300,000.00 is above your authority of ₱250,000.00. You can escalate it, or return it to the loan officer.",
    );
    expect(blockedText(aboveAuthorityEscalated)).toBe(
      "₱300,000.00 is above your authority of ₱250,000.00. It has been escalated. You can still return it to the loan officer.",
    );
  });

  it("tells the maker of a recommendation that someone else has to act on it", () => {
    expect(blockedText(ownRecommendation)).toBe(
      "You made this recommendation, so someone else has to act on it.",
    );
  });

  it("says nothing when nothing is blocked", () => {
    expect(blockedText(withinAuthority)).toBeNull();
    expect(blockedText(NO_REVIEW)).toBeNull();
  });
});

describe("the approver's acts", () => {
  it("are approve, decline, return and escalate, and nothing else from an address", () => {
    expect([...APPROVER_ACTS]).toEqual([
      "approve",
      "decline",
      "return",
      "escalate",
    ]);
    for (const value of ["recommend", "APPROVE", "", "../approve", "book"]) {
      expect(isApproverAct(value)).toBe(false);
    }
    expect(APPROVER_ACTS.map(actionOf)).toEqual([
      "APPROVE",
      "DECLINE",
      "RETURN",
      "ESCALATE",
    ]);
  });

  it("each say what will happen before it does", () => {
    for (const act of APPROVER_ACTS) {
      const words = ACT_WORDS[act];

      expect(words.question("APP-000007")).toMatch(/APP-000007.*\?$/);
      expect(words.consequence.length).toBeGreaterThan(40);
      expect(words.confirm).toMatch(/^Confirm and /);
    }
    // The two that cannot be undone say so.
    expect(ACT_WORDS.approve.consequence).toContain("cannot be undone");
    expect(ACT_WORDS.decline.consequence).toContain("cannot be undone");
  });
});

describe("reviewNotice", () => {
  /** Scenario: A refusal is explained. */
  it("says the action could not be taken because the application has changed, when nothing else stands in the way", () => {
    expect(reviewNotice("refused", NO_REVIEW)).toEqual({
      tone: "bad",
      text: "The action could not be taken because the application has changed, or no longer allows it. This page shows it as it is now.",
    });
    expect(reviewNotice("refused", withinAuthority)?.text).toContain(
      "because the application has changed",
    );
  });

  it("gives the reason the API states now, not one the address names", () => {
    expect(reviewNotice("refused", aboveAuthority)?.text).toBe(
      "The action was not taken. ₱300,000.00 is above your authority of ₱250,000.00. You can escalate it, or return it to the loan officer.",
    );
    expect(reviewNotice("refused", ownRecommendation)?.text).toBe(
      "The action was not taken. You made this recommendation, so someone else has to act on it.",
    );
  });

  it.each([
    ["failed", "as it is now"],
    ["unreachable", "not known whether the action was taken"],
  ])("explains %s", (problem, words) => {
    expect(reviewNotice(problem, NO_REVIEW)?.text).toContain(words);
  });

  it.each([
    undefined,
    "",
    "done",
    "approved",
    // The reasons an address used to be able to name: no longer read.
    "above-authority",
    "own-recommendation",
    "changed",
  ])("has no way to say an act worked, or to name a reason: %j says nothing", (problem) => {
    expect(reviewNotice(problem, aboveAuthority)).toBeNull();
  });
});

describe("reviewProblemOf", () => {
  it.each([
    [409, "refused"],
    [403, "refused"],
    [400, "refused"],
    [500, "failed"],
    [503, "failed"],
  ])("reads a %d as %s", (status, problem) => {
    expect(reviewProblemOf({ status })).toBe(problem);
  });
});

describe("describeApproval", () => {
  const item: ApprovalItem = {
    id: APP,
    reference: "APP-000007",
    status: "RECOMMENDED",
    applicant: { fullName: "Joel Reyes" },
    product: { name: "Personal Loan" },
    recommendation: {
      sequence: 1,
      outcome: "APPROVE",
      amountCentavos: 12_000_000,
      tenorMonths: 36,
      counterOffer: true,
      override: true,
      recommendedBy: { id: "paolo-id", fullName: "Paolo Tan" },
      recommendedAt: "2026-12-01T02:00:00.000Z",
    },
    amountAtStakeCentavos: 12_000_000,
    withinAuthority: true,
    ownRecommendation: false,
  };

  it("says what was recommended, by whom, and that it is within the approver's authority", () => {
    expect(describeApproval(item)).toMatchObject({
      recommended: "Approval at ₱120,000.00 over 36 months",
      marks: ["Counter-offer", "Override"],
      by: "Paolo Tan",
      standing: "Within your authority",
    });
  });

  it("says when a case is above the approver's authority, and when it has been escalated", () => {
    expect(
      describeApproval({ ...item, status: "ESCALATED", withinAuthority: false }),
    ).toMatchObject({
      marks: ["Counter-offer", "Override", "Escalated"],
      standing: "Above your authority",
    });
  });

  it("says when a case is the approver's own recommendation, before anything about authority", () => {
    expect(
      describeApproval({ ...item, ownRecommendation: true }).standing,
    ).toBe("Your own recommendation");
  });
});
