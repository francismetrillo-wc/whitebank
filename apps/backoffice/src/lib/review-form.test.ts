import { describe, expect, it } from "vitest";
import { joelReferral, mariaApproval } from "@/test-support/decisions";
import {
  ACT_FORM_SCHEMAS,
  declineFormSchema,
  fieldErrorsFromIssues,
  isAboutTheForm,
  type RecommendFormInput,
  recommendFormFor,
  recommendFormSchema,
  returnFormSchema,
  reviewFieldErrors,
  reviewFormMessage,
  textFields,
  toRecommendation,
} from "./review-form";

/** Spec: openspec/specs/referral-review/spec.md, "Console recommendation" and "Console approvals". */

const counterOffer: RecommendFormInput = {
  outcome: "APPROVE",
  amount: "120,000",
  tenorMonths: "36",
  reasonCode: "RV-INCOME-VERIFIED",
  rationale: "Six months of payslips show a steady income.",
};

const errorsOf = (
  schema: {
    safeParse: (input: unknown) => { success: boolean; error?: unknown };
  },
  input: unknown,
) => {
  const parsed = schema.safeParse(input);
  return parsed.success
    ? {}
    : fieldErrorsFromIssues(
        parsed.error as Parameters<typeof fieldErrorsFromIssues>[0],
      );
};

describe("recommendFormSchema", () => {
  it("reads a counter-offer as typed: pesos into centavos, months into a number", () => {
    expect(recommendFormSchema.parse(counterOffer)).toEqual({
      outcome: "APPROVE",
      amount: 12_000_000,
      tenorMonths: 36,
      reasonCode: "RV-INCOME-VERIFIED",
      rationale: "Six months of payslips show a steady income.",
    });
  });

  it("needs an amount and a tenor for an approval, and says so at each field", () => {
    expect(
      errorsOf(recommendFormSchema, {
        ...counterOffer,
        amount: "",
        tenorMonths: " ",
      }),
    ).toEqual({
      amount: "Enter the amount to recommend.",
      tenorMonths: "Enter the tenor to recommend.",
    });
  });

  it("says plainly that nothing is not a recommendation: an amount of 0 and a tenor of 0, each at its field", () => {
    const errors = errorsOf(recommendFormSchema, {
      ...counterOffer,
      amount: "0",
      tenorMonths: "0",
    });

    expect(errors).toEqual({
      amount: "Enter an amount above zero.",
      tenorMonths: "Enter a tenor of at least one month.",
    });
    expect(JSON.stringify(errors)).not.toMatch(/Centavos|tenorMonths must/);
  });

  it("does not judge the lending rules: one centavo over one month is well formed, and the API's to refuse", () => {
    expect(
      errorsOf(recommendFormSchema, {
        ...counterOffer,
        amount: "0.01",
        tenorMonths: "1",
      }),
    ).toEqual({});
  });

  it("needs neither for a decline, whatever is left in the fields", () => {
    expect(
      recommendFormSchema.safeParse({
        ...counterOffer,
        outcome: "DECLINE",
        amount: "",
        tenorMonths: "",
      }).success,
    ).toBe(true);
  });

  it.each([
    ["120k", "Enter an amount in pesos, for example 120,000."],
    ["1,20", "Enter an amount in pesos, for example 120,000."],
    ["-5", "Enter an amount in pesos, for example 120,000."],
  ])("catches the amount %j", (amount, message) => {
    expect(errorsOf(recommendFormSchema, { ...counterOffer, amount })).toEqual({
      amount: message,
    });
  });

  it("catches a tenor that is not a whole number of months", () => {
    expect(
      errorsOf(recommendFormSchema, { ...counterOffer, tenorMonths: "2.5" }),
    ).toEqual({
      tenorMonths: "Enter a whole number of months, for example 24.",
    });
  });

  it("does not itself ask for a reason: whether one is needed is the API's to say", () => {
    expect(
      recommendFormSchema.safeParse({
        ...counterOffer,
        reasonCode: "",
        rationale: "",
      }).success,
    ).toBe(true);
  });

  it("holds a rationale that is given to 10 to 500 characters, not counting spaces around it", () => {
    expect(
      errorsOf(recommendFormSchema, {
        ...counterOffer,
        rationale: "too short",
      }),
    ).toEqual({ rationale: "Write at least 10 characters." });
    expect(
      errorsOf(recommendFormSchema, {
        ...counterOffer,
        rationale: "   too short      ",
      }),
    ).toEqual({ rationale: "Write at least 10 characters." });
    expect(
      errorsOf(recommendFormSchema, {
        ...counterOffer,
        rationale: "x".repeat(501),
      }),
    ).toEqual({ rationale: "Write at most 500 characters." });
    expect(
      recommendFormSchema.safeParse({
        ...counterOffer,
        rationale: "x".repeat(500),
      }).success,
    ).toBe(true);
  });

  it("refuses an outcome that is neither approval nor decline", () => {
    expect(
      errorsOf(recommendFormSchema, { ...counterOffer, outcome: "MAYBE" }),
    ).toEqual({ outcome: "Choose approval or decline." });
  });
});

describe("recommendFormFor", () => {
  /** Scenario: The form starts from the system's recommended terms. */
  it("starts from the system's recommended terms: 100,000.00 over 36 months for Joel Reyes", () => {
    expect(
      recommendFormFor({
        requestedAmountCentavos: 20_000_000,
        requestedTenorMonths: 36,
        decision: joelReferral,
      }),
    ).toEqual({
      outcome: "APPROVE",
      amount: "100,000.00",
      tenorMonths: "36",
      reasonCode: "",
      rationale: "",
    });
  });

  it("starts from the terms applied for when the system recommended none", () => {
    expect(
      recommendFormFor({
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
        decision: { ...mariaApproval, recommendedTerms: null },
      }),
    ).toMatchObject({ amount: "150,000.00", tenorMonths: "24" });
  });
});

describe("toRecommendation", () => {
  it("sends an approval with its terms, its reason and its rationale", () => {
    expect(toRecommendation(recommendFormSchema.parse(counterOffer))).toEqual({
      outcome: "APPROVE",
      amountCentavos: 12_000_000,
      tenorMonths: 36,
      reasonCode: "RV-INCOME-VERIFIED",
      rationale: "Six months of payslips show a steady income.",
    });
  });

  it("sends no terms with a decline, whatever was still typed in the fields", () => {
    expect(
      toRecommendation(
        recommendFormSchema.parse({ ...counterOffer, outcome: "DECLINE" }),
      ),
    ).toEqual({
      outcome: "DECLINE",
      reasonCode: "RV-INCOME-VERIFIED",
      rationale: "Six months of payslips show a steady income.",
    });
  });

  it("leaves out a reason and a rationale that were not given, and never says whether it is an override", () => {
    const body = toRecommendation(
      recommendFormSchema.parse({
        ...counterOffer,
        reasonCode: "",
        rationale: "  ",
      }),
    );

    expect(body).toEqual({
      outcome: "APPROVE",
      amountCentavos: 12_000_000,
      tenorMonths: 36,
    });
    expect(body).not.toHaveProperty("override");
  });
});

describe("the approver's forms", () => {
  /** Scenario: Declining in the console needs a reason. */
  it("need a reason and a note of at least 10 characters to decline", () => {
    expect(errorsOf(declineFormSchema, { reasonCode: "", note: "" })).toEqual({
      reasonCode: "Choose a reason.",
      note: "Write at least 10 characters.",
    });
    expect(
      declineFormSchema.parse({
        reasonCode: "RV-AFFORDABILITY",
        note: "  Obligations were understated.  ",
      }),
    ).toEqual({
      reasonCode: "RV-AFFORDABILITY",
      note: "Obligations were understated.",
    });
  });

  it("need a note of 10 to 500 characters to return", () => {
    expect(errorsOf(returnFormSchema, { note: "123456789" })).toEqual({
      note: "Write at least 10 characters.",
    });
    expect(errorsOf(returnFormSchema, { note: "x".repeat(501) })).toEqual({
      note: "Write at most 500 characters.",
    });
    expect(returnFormSchema.safeParse({ note: "1234567890" }).success).toBe(
      true,
    );
  });

  it("check nothing before an approval or an escalation, which carry nothing", () => {
    const empty = { reasonCode: "", note: "" };

    expect(ACT_FORM_SCHEMAS.approve.safeParse(empty).success).toBe(true);
    expect(ACT_FORM_SCHEMAS.escalate.safeParse(empty).success).toBe(true);
    expect(ACT_FORM_SCHEMAS.decline.safeParse(empty).success).toBe(false);
    expect(ACT_FORM_SCHEMAS.return.safeParse(empty).success).toBe(false);
  });
});

describe("textFields", () => {
  it("reads what a browser posted as text, and a field that did not arrive as empty", () => {
    const data = new FormData();
    data.set("note", "Please confirm the employment date.");
    data.set("upload", new Blob(["x"]));

    expect(textFields(data, ["note", "reasonCode", "upload"] as const)).toEqual(
      {
        note: "Please confirm the employment date.",
        reasonCode: "",
        upload: "",
      },
    );
  });
});

describe("a refusal from the API, back on the form", () => {
  const overrideWithoutReason = {
    type: "/problems/override-reason-required",
    title: "A reason is required",
    status: 422,
    errors: [
      { field: "reasonCode", messages: ["A reason code is required."] },
      {
        field: "rationale",
        messages: ["A rationale of 10 to 500 characters is required."],
      },
    ],
  };

  /** Scenario: An override without a reason is explained. */
  it("says a reason and a rationale are needed because this differs from the system's recommendation", () => {
    expect(reviewFormMessage(overrideWithoutReason)).toBe(
      "A reason and a rationale are needed, because this differs from the system's recommendation.",
    );
    expect(reviewFieldErrors(overrideWithoutReason)).toEqual({
      fieldErrors: {
        reasonCode: "A reason code is required.",
        rationale: "A rationale of 10 to 500 characters is required.",
      },
      other: [],
    });
  });

  it("puts the API's message about the amount at the form's amount field", () => {
    expect(
      reviewFieldErrors({
        type: "/problems/terms-not-allowed",
        title: "Terms not allowed",
        status: 422,
        errors: [
          {
            field: "amountCentavos",
            messages: [
              "The amount cannot be more than the ₱200,000.00 applied for.",
            ],
          },
          { field: "somethingElse", messages: ["Not a field of the form."] },
        ],
      }),
    ).toEqual({
      fieldErrors: {
        amount: "The amount cannot be more than the ₱200,000.00 applied for.",
      },
      other: ["Not a field of the form."],
    });
  });

  it.each([
    ["/problems/terms-not-allowed", "These terms cannot be recommended."],
    ["/problems/validation-failed", "Some values are not valid."],
    [
      "/problems/rate-limited",
      "Too many requests. Wait a minute and try again.",
    ],
    [
      "/problems/something-new",
      "The request could not be completed. Try again in a moment.",
    ],
  ])("has words for %s", (type, message) => {
    expect(reviewFormMessage({ type, title: "x", status: 422 })).toBe(message);
  });

  it("keeps on the form only a refusal of what was typed", () => {
    const problem = (status: number) => ({ type: "x", title: "x", status });

    for (const status of [400, 422, 429]) {
      expect(isAboutTheForm(problem(status))).toBe(true);
    }
    // The application changed, is above the caller's authority, is not
    // theirs: said on the application's page, beside how things now stand.
    for (const status of [403, 404, 409, 500]) {
      expect(isAboutTheForm(problem(status))).toBe(false);
    }
  });
});
