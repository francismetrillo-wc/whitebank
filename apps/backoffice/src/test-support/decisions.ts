import type { Decision } from "@/lib/decisions";

/**
 * Decisions as the API returns them for the seeded applicants on
 * 1 December 2026, for the console's unit tests. The figures are the ones
 * the API's own tests assert; nothing here is computed.
 */

const answeredBy = (provider: string) =>
  ({
    status: "ANSWERED",
    answer: { provider: { provider, mode: "simulated" } },
  }) as const;

const bothAnswered = {
  decisionDate: "2026-12-01",
  screening: answeredBy("simulated-screening"),
  bureau: answeredBy("simulated-credit-bureau"),
};

/** Maria Santos, ₱150,000.00 over 24 months: approved automatically. */
export const mariaApproval: Decision = {
  id: "11111111-1111-4111-8111-111111111111",
  sequence: 1,
  decidedAt: "2026-12-01T02:00:00.000Z",
  simulated: true,
  policyVersion: "v1",
  outcome: "APPROVE",
  complete: true,
  score: 742,
  grade: "A",
  scoreParts: [
    { part: "BASE", label: "Base", points: 350 },
    { part: "BUREAU_FILE", label: "Credit bureau file", points: 235 },
    { part: "DEBT_TO_INCOME", label: "Debt to income", points: 87 },
    {
      part: "YEARS_WITH_EMPLOYER",
      label: "Years with the employer",
      points: 70,
    },
    {
      part: "MISSED_PAYMENT",
      label: "Missed payment in the last 12 months",
      points: 0,
    },
  ],
  rules: [
    {
      id: "AGE",
      kind: "KNOCKOUT",
      name: "Age 21 to 65",
      result: "PASSED",
      value: "31 years",
    },
    {
      id: "SANCTIONS",
      kind: "KNOCKOUT",
      name: "No sanctions or watchlist match",
      result: "PASSED",
      value: "Clear",
    },
    {
      id: "EXISTING_DEFAULT",
      kind: "KNOCKOUT",
      name: "No existing default",
      result: "PASSED",
      value: "None",
    },
    {
      id: "DEBT_CAP",
      kind: "KNOCKOUT",
      name: "Debt to income at or below 50%",
      result: "PASSED",
      value: "15.38%",
    },
    {
      id: "IDENTITY",
      kind: "TRIGGER",
      name: "Identity verified",
      result: "NOT_TRIGGERED",
      value: "Verified",
    },
    {
      id: "THIN_FILE",
      kind: "TRIGGER",
      name: "Credit bureau file is not thin",
      result: "NOT_TRIGGERED",
      value: "Full file",
    },
    {
      id: "DEBT_REFERRAL",
      kind: "TRIGGER",
      name: "Debt to income at or below 40%",
      result: "NOT_TRIGGERED",
      value: "15.38%",
    },
    {
      id: "AMOUNT_LIMIT",
      kind: "TRIGGER",
      name: "Amount within the automatic approval limit",
      result: "NOT_TRIGGERED",
      value: "₱150,000.00 against a limit of ₱300,000.00",
    },
  ],
  reasons: [],
  recommendedTerms: { amountCentavos: 15_000_000, tenorMonths: 24 },
  pricing: { grade: "A", monthlyRateBp: 120 },
  inputs: bothAnswered,
};

/** Joel Reyes, ₱200,000.00 over 36 months: referred, thin file. */
export const joelReferral: Decision = {
  ...mariaApproval,
  id: "22222222-2222-4222-8222-222222222222",
  outcome: "REFER",
  score: 612,
  grade: "C",
  scoreParts: [
    { part: "BASE", label: "Base", points: 350 },
    { part: "BUREAU_FILE", label: "Credit bureau file", points: 145 },
    { part: "DEBT_TO_INCOME", label: "Debt to income", points: 87 },
    {
      part: "YEARS_WITH_EMPLOYER",
      label: "Years with the employer",
      points: 30,
    },
    {
      part: "MISSED_PAYMENT",
      label: "Missed payment in the last 12 months",
      points: 0,
    },
  ],
  rules: mariaApproval.rules.map((rule) =>
    rule.id === "THIN_FILE"
      ? { ...rule, result: "TRIGGERED", value: "Thin file" }
      : rule,
  ),
  reasons: [
    { code: "R-THIN-FILE", text: "Thin credit bureau file." },
    {
      code: "R-SCORE-BAND",
      text: "The score is in the referral band, 600 to 699.",
    },
  ],
  recommendedTerms: { amountCentavos: 10_000_000, tenorMonths: 36 },
  pricing: { grade: "C", monthlyRateBp: 160 },
};

/** Ramon Cruz: declined on a sanctions match, before any score. */
export const ramonDecline: Decision = {
  ...mariaApproval,
  id: "33333333-3333-4333-8333-333333333333",
  outcome: "DECLINE",
  score: null,
  grade: null,
  scoreParts: [],
  rules: mariaApproval.rules.map((rule) => {
    if (rule.id === "SANCTIONS") {
      return { ...rule, result: "FAILED", value: "Match" };
    }
    return rule.kind === "TRIGGER"
      ? { ...rule, result: "NOT_EVALUATED", value: null }
      : rule;
  }),
  reasons: [{ code: "K-SANCTIONS", text: "Sanctions or watchlist match." }],
  recommendedTerms: null,
  pricing: null,
};

/** Maria Santos while the credit bureau was down: referred, nothing scored. */
export const bureauOutageReferral: Decision = {
  ...mariaApproval,
  id: "44444444-4444-4444-8444-444444444444",
  outcome: "REFER",
  complete: false,
  score: null,
  grade: null,
  scoreParts: [],
  rules: mariaApproval.rules.map((rule) =>
    rule.kind === "TRIGGER" || rule.id === "EXISTING_DEFAULT"
      ? { ...rule, result: "NOT_EVALUATED", value: null }
      : rule,
  ),
  reasons: [
    {
      code: "R-BUREAU-UNAVAILABLE",
      text: "The credit bureau did not answer.",
    },
  ],
  recommendedTerms: null,
  pricing: null,
  inputs: {
    ...bothAnswered,
    bureau: { status: "UNAVAILABLE", reason: "OUTAGE" },
  },
};
