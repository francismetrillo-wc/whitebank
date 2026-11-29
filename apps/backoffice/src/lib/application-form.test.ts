import { describe, expect, it } from "vitest";
import {
  applicationFormSchema,
  EMPTY_FORM,
  fieldErrorsFromProblem,
  fieldErrorsFromSchema,
  formForApplicant,
  formForApplication,
  formInputFromFormData,
  formMessage,
  INITIAL_FORM_STATE,
  isUnreachable,
  stateAfterFailure,
  toApiValues,
} from "./application-form";
import type { Applicant, Application } from "./applications";
import { ApiProblem } from "./problems";

const maria: Applicant = {
  id: "a1",
  reference: "APL-0001",
  fullName: "Maria Santos",
  dateOfBirth: "1995-03-14",
  employerName: "Lumen Health Systems",
  employedSince: "2019-06-01",
  monthlyIncomeCentavos: 7_800_000,
  monthlyObligationsCentavos: 1_200_000,
};

const typed = {
  requestedAmount: "150,000",
  requestedTenorMonths: "24",
  declaredMonthlyIncome: "78,000.00",
  monthlyObligations: "12,000.00",
  consentCreditBureau: true,
  consentDataProcessing: true,
  consentTerms: true,
};

describe("applicationFormSchema", () => {
  it("turns what was typed into centavos, months and ticks", () => {
    expect(applicationFormSchema.parse(typed)).toEqual({
      requestedAmount: 15_000_000,
      requestedTenorMonths: 24,
      declaredMonthlyIncome: 7_800_000,
      monthlyObligations: 1_200_000,
      consentCreditBureau: true,
      consentDataProcessing: true,
      consentTerms: true,
    });
  });

  it("reads an empty field as not entered, which a draft allows", () => {
    expect(applicationFormSchema.parse(EMPTY_FORM)).toEqual({
      requestedAmount: null,
      requestedTenorMonths: null,
      declaredMonthlyIncome: null,
      monthlyObligations: null,
      consentCreditBureau: false,
      consentDataProcessing: false,
      consentTerms: false,
    });
  });

  it("reads obligations of 0 as zero, not as not entered", () => {
    expect(
      applicationFormSchema.parse({ ...typed, monthlyObligations: "0" })
        .monthlyObligations,
    ).toBe(0);
  });

  it.each(["0", "0.00", " 0 "])(
    "says plainly, at the field, that an income of %j is not an income, and never in the API's field names",
    (income) => {
      const result = applicationFormSchema.safeParse({
        ...typed,
        declaredMonthlyIncome: income,
      });

      expect(result.success).toBe(false);
      const errors = fieldErrorsFromSchema(result.error!);
      expect(errors).toEqual({
        declaredMonthlyIncome:
          "Enter an income above zero, or leave it empty until it is known.",
      });
      expect(JSON.stringify(errors)).not.toMatch(/Centavos|must not be less/);
    },
  );

  it("still lets an income be left empty in a draft, and takes one centavo as an income", () => {
    expect(
      applicationFormSchema.parse({ ...typed, declaredMonthlyIncome: "" })
        .declaredMonthlyIncome,
    ).toBeNull();
    expect(
      applicationFormSchema.parse({ ...typed, declaredMonthlyIncome: "0.01" })
        .declaredMonthlyIncome,
    ).toBe(1);
  });

  it("says to enter an amount in pesos when the amount is not one", () => {
    const result = applicationFormSchema.safeParse({
      ...typed,
      requestedAmount: "150k",
    });

    expect(result.success).toBe(false);
    expect(fieldErrorsFromSchema(result.error!)).toEqual({
      requestedAmount:
        "Enter an amount in pesos, for example 150,000 or 150,000.50.",
    });
  });

  it.each(["24.5", "two years", "-6", "1e2", "12345"])(
    "refuses a tenor of %j",
    (tenor) => {
      const result = applicationFormSchema.safeParse({
        ...typed,
        requestedTenorMonths: tenor,
      });

      expect(result.success).toBe(false);
      expect(fieldErrorsFromSchema(result.error!)).toEqual({
        requestedTenorMonths: "Enter a whole number of months, for example 24.",
      });
    },
  );

  it("reports every malformed field at once", () => {
    const result = applicationFormSchema.safeParse({
      ...typed,
      requestedAmount: "1,50",
      declaredMonthlyIncome: "0.999",
      monthlyObligations: "none",
    });

    expect(Object.keys(fieldErrorsFromSchema(result.error!))).toEqual([
      "requestedAmount",
      "declaredMonthlyIncome",
      "monthlyObligations",
    ]);
  });

  it("does not judge the lending rules: an amount of one peso is well formed", () => {
    // Whether ₱1.00 is allowed is the product's business, decided by the API.
    expect(
      applicationFormSchema.parse({ ...typed, requestedAmount: "1" })
        .requestedAmount,
    ).toBe(100);
  });
});

describe("the form's starting values", () => {
  it("fills in what is on file when an applicant is chosen", () => {
    expect(formForApplicant(maria)).toEqual({
      requestedAmount: "",
      requestedTenorMonths: "",
      declaredMonthlyIncome: "78,000.00",
      monthlyObligations: "12,000.00",
      consentCreditBureau: false,
      consentDataProcessing: false,
      consentTerms: false,
    });
  });

  it("shows obligations of zero on file as 0.00, not as empty", () => {
    expect(
      formForApplicant({ ...maria, monthlyObligationsCentavos: 0 })
        .monthlyObligations,
    ).toBe("0.00");
  });

  it("shows a draft exactly as stored, empty where nothing was entered", () => {
    const draft = {
      requestedAmountCentavos: 15_000_000,
      requestedTenorMonths: null,
      declaredMonthlyIncomeCentavos: null,
      monthlyObligationsCentavos: 0,
      consentCreditBureau: true,
      consentDataProcessing: false,
      consentTerms: false,
    } as Application;

    expect(formForApplication(draft)).toEqual({
      requestedAmount: "150,000.00",
      requestedTenorMonths: "",
      declaredMonthlyIncome: "",
      monthlyObligations: "0.00",
      consentCreditBureau: true,
      consentDataProcessing: false,
      consentTerms: false,
    });
  });

  it("gives values that read back as what is stored", () => {
    const stored = {
      requestedAmountCentavos: 15_000_050,
      requestedTenorMonths: 24,
      declaredMonthlyIncomeCentavos: 7_800_000,
      monthlyObligationsCentavos: 1_200_000,
      consentCreditBureau: true,
      consentDataProcessing: true,
      consentTerms: false,
    };

    expect(
      toApiValues(
        applicationFormSchema.parse(formForApplication(stored as Application)),
      ),
    ).toEqual(stored);
  });
});

describe("formInputFromFormData", () => {
  it("reads text fields as typed and a ticked box as ticked", () => {
    const data = new FormData();
    data.set("requestedAmount", "150,000");
    data.set("requestedTenorMonths", "24");
    data.set("consentCreditBureau", "on");

    expect(formInputFromFormData(data)).toEqual({
      requestedAmount: "150,000",
      requestedTenorMonths: "24",
      declaredMonthlyIncome: "",
      monthlyObligations: "",
      consentCreditBureau: true,
      // An unticked box is simply not posted.
      consentDataProcessing: false,
      consentTerms: false,
    });
  });

  it("ignores a file sent where text was expected", () => {
    const data = new FormData();
    data.set("requestedAmount", new Blob(["x"]), "amount.txt");

    expect(formInputFromFormData(data).requestedAmount).toBe("");
  });
});

describe("toApiValues", () => {
  it("names the fields as the API does, with null for not entered", () => {
    expect(toApiValues(applicationFormSchema.parse(EMPTY_FORM))).toEqual({
      requestedAmountCentavos: null,
      requestedTenorMonths: null,
      declaredMonthlyIncomeCentavos: null,
      monthlyObligationsCentavos: null,
      consentCreditBureau: false,
      consentDataProcessing: false,
      consentTerms: false,
    });
  });
});

describe("refusals from the API", () => {
  const outsideLimits = {
    type: "/problems/outside-product-limits",
    title: "Outside the product limits",
    status: 422,
    errors: [
      {
        field: "requestedAmountCentavos",
        messages: ["The amount must be between ₱20,000.00 and ₱500,000.00."],
      },
      {
        field: "requestedTenorMonths",
        messages: ["The tenor must be between 6 and 36 months."],
      },
    ],
  };

  it("puts each message at the form field it concerns", () => {
    expect(fieldErrorsFromProblem(outsideLimits)).toEqual({
      fieldErrors: {
        requestedAmount:
          "The amount must be between ₱20,000.00 and ₱500,000.00.",
        requestedTenorMonths: "The tenor must be between 6 and 36 months.",
      },
      other: [],
    });
  });

  it("keeps a message about something the form has no field for", () => {
    expect(
      fieldErrorsFromProblem({
        type: "/problems/unknown-applicant",
        title: "Unknown applicant",
        status: 422,
        errors: [
          {
            field: "applicantId",
            messages: ["There is no applicant with this id."],
          },
        ],
      }),
    ).toEqual({
      fieldErrors: {},
      other: ["There is no applicant with this id."],
    });
  });

  it("copes with a refusal that names no fields", () => {
    expect(
      fieldErrorsFromProblem({
        type: "/problems/wrong-state",
        title: "Wrong state",
        status: 409,
      }),
    ).toEqual({ fieldErrors: {}, other: [] });
  });

  it.each([
    [
      "/problems/outside-product-limits",
      "Some values are outside what this product allows.",
    ],
    ["/problems/validation-failed", "Some values are not valid."],
    ["/problems/application-incomplete", "The application is incomplete."],
    [
      "/problems/wrong-state",
      "This application has been submitted and can no longer be changed.",
    ],
    ["/problems/not-found", "This application no longer exists."],
    ["/problems/not-permitted", "Your role cannot do this."],
    [
      "/problems/rate-limited",
      "Too many requests. Wait a minute and try again.",
    ],
    [
      "about:blank",
      "The request could not be completed. Try again in a moment.",
    ],
  ])("says the right thing for %s", (type, message) => {
    expect(formMessage({ type, title: "x", status: 400 })).toBe(message);
  });

  describe("stateAfterFailure", () => {
    it("turns a refusal into messages and keeps what was typed", () => {
      const state = stateAfterFailure(
        INITIAL_FORM_STATE,
        typed,
        new ApiProblem(outsideLimits),
      );

      expect(state).toEqual({
        attempt: 1,
        message: "Some values are outside what this product allows.",
        fieldErrors: {
          requestedAmount:
            "The amount must be between ₱20,000.00 and ₱500,000.00.",
          requestedTenorMonths: "The tenor must be between 6 and 36 months.",
        },
        values: typed,
      });
    });

    it("counts each answer, so the form is rebuilt each time", () => {
      const first = stateAfterFailure(
        INITIAL_FORM_STATE,
        typed,
        new ApiProblem(outsideLimits),
      );
      const second = stateAfterFailure(
        first,
        typed,
        new ApiProblem(outsideLimits),
      );

      expect(second.attempt).toBe(2);
    });

    it("says the service did not answer when it could not be reached", () => {
      const state = stateAfterFailure(
        INITIAL_FORM_STATE,
        typed,
        new TypeError("fetch failed"),
      );

      expect(state.message).toMatch(/did not answer/);
      expect(state.values).toEqual(typed);
    });

    it("throws on anything it cannot explain, such as the redirect to sign-in", () => {
      const redirect = new Error("NEXT_REDIRECT");

      expect(() =>
        stateAfterFailure(INITIAL_FORM_STATE, typed, redirect),
      ).toThrow(redirect);
    });
  });

  it("tells an unreachable API from a refusal", () => {
    const timeout = new Error("The operation timed out");
    timeout.name = "TimeoutError";

    expect(isUnreachable(new TypeError("fetch failed"))).toBe(true);
    expect(isUnreachable(timeout)).toBe(true);
    expect(isUnreachable(new ApiProblem(outsideLimits))).toBe(false);
    expect(isUnreachable(new Error("anything else"))).toBe(false);
  });
});
