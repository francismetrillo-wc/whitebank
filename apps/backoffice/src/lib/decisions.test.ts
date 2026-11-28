import { describe, expect, it } from "vitest";
import {
  bureauOutageReferral,
  joelReferral,
  mariaApproval,
  ramonDecline,
} from "@/test-support/decisions";
import {
  answeringProviders,
  answeringProvidersText,
  decisionBasis,
  type DecisionResult,
  describeDecision,
  missingServices,
  monthlyRateText,
  outcomeLabel,
  type Replay,
  replayNotice,
  runDecisionOffer,
  runNotice,
  scoreText,
} from "./decisions";

/** Spec: openspec/specs/credit-decision/spec.md, "Console decision view". */

describe("outcomeLabel", () => {
  it.each([
    ["APPROVE", "Approved automatically"],
    ["REFER", "Referred for review"],
    ["DECLINE", "Declined"],
  ])("shows %s as %s", (outcome, label) => {
    expect(outcomeLabel(outcome)).toBe(label);
  });

  it("shows an outcome it does not know as it is, not as nothing", () => {
    expect(outcomeLabel("ESCALATE")).toBe("ESCALATE");
  });
});

describe("monthlyRateText", () => {
  it.each([
    [120, "1.20% a month"],
    [140, "1.40% a month"],
    [160, "1.60% a month"],
    [5, "0.05% a month"],
    [1000, "10.00% a month"],
    [0, "0.00% a month"],
  ])("shows %d basis points as %s", (basisPoints, text) => {
    expect(monthlyRateText(basisPoints)).toBe(text);
  });

  it.each([1.5, -1, Number.NaN])(
    "refuses %s: a rate is a whole number of basis points",
    (basisPoints) => {
      expect(() => monthlyRateText(basisPoints)).toThrow(RangeError);
    },
  );
});

describe("describeDecision", () => {
  /** Scenario: An approval in the console. */
  it("describes Maria Santos's approval: 742, grade A, policy v1, simulated, and the make-up of the score", () => {
    const view = describeDecision(mariaApproval);

    expect(view).toMatchObject({
      title: "Decision 1",
      outcome: "Approved automatically",
      score: "Score 742, grade A",
      scored: true,
      policy: "Policy v1",
      simulated: true,
      reasons: [],
      missing: [],
      recommended: "₱150,000.00 over 24 months",
      price: "1.20% a month (grade A)",
    });
    expect(view.parts).toEqual([
      { label: "Base", points: "350" },
      { label: "Credit bureau file", points: "+235" },
      { label: "Debt to income", points: "+87" },
      { label: "Years with the employer", points: "+70" },
      { label: "Missed payment in the last 12 months", points: "0" },
    ]);
    // 02:00 UTC is 10:00 in the morning in the Philippines.
    expect(view.decidedAt).toContain("Dec 1, 2026");
    expect(view.decidedAt).toMatch(/10:00:00\sAM/);
  });

  /** Scenario: A referral in the console. */
  it("describes Joel Reyes's referral: 612, grade C, both reasons, and ₱100,000.00 over 36 months", () => {
    const view = describeDecision(joelReferral);

    expect(view).toMatchObject({
      outcome: "Referred for review",
      score: "Score 612, grade C",
      recommended: "₱100,000.00 over 36 months",
      price: "1.60% a month (grade C)",
    });
    expect(view.reasons.map((reason) => reason.text)).toEqual([
      "Thin credit bureau file.",
      "The score is in the referral band, 600 to 699.",
    ]);
    expect(view.rules.find((rule) => rule.id === "THIN_FILE")).toMatchObject({
      kind: "Referral trigger",
      result: "Triggered",
      value: "Thin file",
      attention: true,
    });
  });

  /** Scenario: A decline in the console. */
  it("describes Ramon Cruz's decline: the reason, and that no score was calculated", () => {
    const view = describeDecision(ramonDecline);

    expect(view).toMatchObject({
      outcome: "Declined",
      score: "No score was calculated.",
      scored: false,
      parts: [],
      recommended: null,
      price: null,
    });
    expect(view.reasons).toEqual([
      { code: "K-SANCTIONS", text: "Sanctions or watchlist match." },
    ]);
    expect(view.rules.find((rule) => rule.id === "SANCTIONS")).toMatchObject({
      kind: "Knockout",
      result: "Failed",
      value: "Match",
      attention: true,
    });
    // A rule that was not evaluated says so, and shows a dash for its value.
    expect(view.rules.find((rule) => rule.id === "IDENTITY")).toMatchObject({
      result: "Not evaluated",
      value: "—",
      attention: false,
    });
  });

  it("shows a point taken away with its minus sign", () => {
    const view = describeDecision({
      ...mariaApproval,
      scoreParts: [
        {
          part: "MISSED_PAYMENT",
          label: "Missed payment in the last 12 months",
          points: -70,
        },
      ],
    });

    expect(view.parts).toEqual([
      { label: "Missed payment in the last 12 months", points: "-70" },
    ]);
  });

  it("says which service did not answer for a decision made without one", () => {
    const view = describeDecision(bureauOutageReferral);

    expect(view.missing).toEqual([
      "The credit bureau did not answer: it was unavailable.",
    ]);
    expect(view.score).toBe("No score was calculated.");
  });
});

describe("missingServices and answeringProviders", () => {
  const without = (
    bureau: string | null,
    screening: string | null,
  ): typeof mariaApproval => ({
    ...mariaApproval,
    inputs: {
      ...mariaApproval.inputs,
      bureau: bureau
        ? { status: "UNAVAILABLE", reason: bureau }
        : mariaApproval.inputs.bureau,
      screening: screening
        ? { status: "UNAVAILABLE", reason: screening }
        : mariaApproval.inputs.screening,
    },
  });

  it("names nothing when both services answered, and both providers by name", () => {
    expect(missingServices(mariaApproval)).toEqual([]);
    expect(answeringProviders(mariaApproval)).toEqual([
      "simulated-credit-bureau",
      "simulated-screening",
    ]);
  });

  it.each([
    ["OUTAGE", "it was unavailable"],
    ["TIMEOUT", "it took too long to answer"],
    ["ERROR", "it failed"],
    ["SOMETHING_NEW", "no answer came back"],
  ])("explains a bureau that did not answer with %s", (reason, words) => {
    expect(missingServices(without(reason, null))).toEqual([
      `The credit bureau did not answer: ${words}.`,
    ]);
  });

  it("names both services, the bureau first, when neither answered", () => {
    const neither = without("OUTAGE", "TIMEOUT");

    expect(missingServices(neither)).toEqual([
      "The credit bureau did not answer: it was unavailable.",
      "The screening service did not answer: it took too long to answer.",
    ]);
    expect(answeringProviders(neither)).toEqual([]);
  });
});

describe("runDecisionOffer", () => {
  /** Scenario: An approval in the console ("offers no way to run the decision again"). */
  it("offers nothing when the API says the decision may not be run", () => {
    expect(
      runDecisionOffer({ canRunDecision: false, decisionCount: 1 }),
    ).toBeNull();
  });

  /** Scenario: A decision that did not run is shown with the way to run it. */
  it("offers to run a decision that did not run, and says it did not", () => {
    const offer = runDecisionOffer({ canRunDecision: true, decisionCount: 0 });

    expect(offer?.label).toBe("Run the decision");
    expect(offer?.explanation).toContain("its decision did not run");
  });

  /** Scenario: Running the decision again in the console. */
  it("offers to run again a decision made without a service", () => {
    const offer = runDecisionOffer({ canRunDecision: true, decisionCount: 1 });

    expect(offer?.label).toBe("Run the decision again");
    expect(offer?.explanation).toContain("did not answer");
  });

  it("never offers on its own judgement: a count alone is not enough", () => {
    expect(
      runDecisionOffer({ canRunDecision: false, decisionCount: 0 }),
    ).toBeNull();
  });
});

describe("runNotice", () => {
  it("has no way to say a run worked: an address must not be able to claim it", () => {
    // When a run works the page shows the new decision, read from the API.
    expect(runNotice("done")).toBeNull();
  });

  /** Scenario: A refused run is explained. */
  it("says the decision cannot be run again, and that the page shows the one it has", () => {
    const notice = runNotice("refused");

    expect(notice?.tone).toBe("bad");
    expect(notice?.text).toContain(
      "The decision cannot be run again for this application.",
    );
    expect(notice?.text).toContain("the decision it now has");
  });

  it.each(["failed", "unreachable"])(
    "does not claim to know what happened after %s",
    (result) => {
      const notice = runNotice(result);

      expect(notice?.tone).toBe("bad");
      expect(notice?.text).toContain("as it is now");
    },
  );

  it.each([undefined, "", "anything-else"])("says nothing for %j", (result) => {
    expect(runNotice(result)).toBeNull();
  });
});

describe("replayNotice", () => {
  // What a policy returns: the record without what the record adds to it.
  const stored: DecisionResult = {
    policyVersion: mariaApproval.policyVersion,
    outcome: mariaApproval.outcome,
    complete: mariaApproval.complete,
    score: mariaApproval.score,
    grade: mariaApproval.grade,
    scoreParts: mariaApproval.scoreParts,
    rules: mariaApproval.rules,
    reasons: mariaApproval.reasons,
    recommendedTerms: mariaApproval.recommendedTerms,
    pricing: mariaApproval.pricing,
  };
  const replay = (changes: Partial<Replay> = {}): Replay => ({
    recordId: mariaApproval.id,
    policyVersion: "v1",
    matches: true,
    stored,
    replayed: stored,
    ...changes,
  });

  /** Scenario: Replaying in the console. */
  it("says the replay matches the stored decision", () => {
    const notice = replayNotice({
      state: "replayed",
      decision: mariaApproval,
      replay: replay(),
    });

    expect(notice.tone).toBe("good");
    expect(notice.text).toContain("it matches the stored decision");
    expect(notice.text).toContain("Replay of decision 1");
    expect(notice.text).toContain("Policy v1");
    expect(notice.text).toContain("Score 742, grade A");
  });

  it("says so plainly when a replay does not match, with both results", () => {
    const notice = replayNotice({
      state: "replayed",
      decision: mariaApproval,
      replay: replay({
        matches: false,
        replayed: { ...stored, outcome: "REFER", score: 690, grade: "C" },
      }),
    });

    expect(notice.tone).toBe("bad");
    expect(notice.text).toContain("does NOT match");
    expect(notice.text).toContain(
      "Stored: Approved automatically; Score 742, grade A.",
    );
    expect(notice.text).toContain("Referred for review; Score 690, grade C.");
  });

  /** Scenario: A replay that cannot be made is explained. */
  it("says the record was not found", () => {
    const notice = replayNotice({ state: "not-found" });

    expect(notice.tone).toBe("bad");
    expect(notice.text).toContain("was not found");
  });

  it("says the service did not answer, and does not claim a result", () => {
    const notice = replayNotice({ state: "unavailable" });

    expect(notice.tone).toBe("bad");
    expect(notice.text).toContain("could not be made");
    expect(notice.text).not.toContain("matches");
  });
});

describe("scoreText", () => {
  it("gives the score and grade, or says there is none", () => {
    expect(scoreText({ score: 707, grade: "B" })).toBe("Score 707, grade B");
    expect(scoreText({ score: null, grade: null })).toBe(
      "No score was calculated.",
    );
  });
});

describe("a decision of edition 2.0 names the two services it also asked", () => {
  const answered = (provider: string) => ({
    status: "ANSWERED" as const,
    answer: { provider: { provider, mode: "SIMULATED" } },
  });
  const inputs = {
    decisionDate: "2026-12-01",
    screening: answered("simulated-screening"),
    bureau: answered("simulated-credit-bureau"),
  };
  const editionTwo = {
    ...inputs,
    fraud: answered("simulated-fraud-check"),
    incomeOnFile: answered("simulated-customer-profile"),
  };

  it("a decision of edition 1.0 reads as it always did", () => {
    expect(decisionBasis({ inputs })).toBe(
      "Made by the system from the application, the applicant on file and the answers of the simulated screening service and credit bureau.",
    );
    expect(decisionBasis(null)).toBe(decisionBasis({ inputs }));
    expect(answeringProvidersText({ inputs })).toBe(
      "simulated-credit-bureau and simulated-screening",
    );
    expect(missingServices({ inputs })).toEqual([]);
  });

  it("one of edition 2.0 names the fraud check and the customer profile service too", () => {
    expect(decisionBasis({ inputs: editionTwo })).toBe(
      "Made by the system from the application, the applicant on file and the answers of the simulated screening service, credit bureau, fraud check and customer profile service.",
    );
    expect(answeringProvidersText({ inputs: editionTwo })).toBe(
      "simulated-credit-bureau, simulated-screening, simulated-fraud-check and simulated-customer-profile",
    );
  });

  it("and says which of them did not answer", () => {
    const missing = missingServices({
      inputs: {
        ...editionTwo,
        fraud: { status: "UNAVAILABLE", reason: "OUTAGE" },
        incomeOnFile: { status: "UNAVAILABLE", reason: "TIMEOUT" },
      },
    });

    expect(missing).toEqual([
      "The fraud check did not answer: it was unavailable.",
      "The customer profile service did not answer: it took too long to answer.",
    ]);
  });
});
