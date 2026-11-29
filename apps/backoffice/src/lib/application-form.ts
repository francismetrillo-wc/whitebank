import { z } from "zod";
import type { Applicant, Application } from "./applications";
import { parsePesos, pesosForInput } from "./pesos";
import { ApiProblem, type ProblemDetails } from "./problems";

/**
 * The application form: what staff type, the shape the API takes, and how a
 * refusal finds its way back to a field.
 *
 * One Zod schema describes the form. It runs in the browser through
 * react-hook-form and again in the server action, which trusts nothing the
 * browser sent. It checks only that what was typed is well formed (a peso
 * amount, a whole number of months). Whether an amount or a tenor is
 * allowed is a lending rule, and lending rules live in the API.
 */

/** A peso amount typed into a field, or nothing. Becomes integer centavos or null. */
export const pesoAmount = (example: string) =>
  z
    .string()
    .trim()
    .transform((text, context): number | null => {
      if (text === "") return null;
      const centavos = parsePesos(text);
      if (centavos === null) {
        context.issues.push({
          code: "custom",
          message: `Enter an amount in pesos, for example ${example}.`,
          input: text,
        });
        return z.NEVER;
      }
      return centavos;
    });

/** A whole number of months typed into a field, or nothing. */
export const wholeMonths = z
  .string()
  .trim()
  .transform((text, context): number | null => {
    if (text === "") return null;
    if (!/^\d{1,4}$/.test(text)) {
      context.issues.push({
        code: "custom",
        message: "Enter a whole number of months, for example 24.",
        input: text,
      });
      return z.NEVER;
    }
    return Number(text);
  });

export const applicationFormSchema = z
  .object({
    requestedAmount: pesoAmount("150,000 or 150,000.50"),
    requestedTenorMonths: wholeMonths,
    declaredMonthlyIncome: pesoAmount("78,000"),
    monthlyObligations: pesoAmount("12,000, or 0 if there are none"),
    consentCreditBureau: z.boolean(),
    consentDataProcessing: z.boolean(),
    consentTerms: z.boolean(),
  })
  .check((context) => {
    // An income of nothing is not an income. The API refuses it too, in
    // the words of its own field names; here it is said plainly, at the
    // field. Obligations of 0 are a real answer and are left alone.
    if (context.value.declaredMonthlyIncome === 0) {
      context.issues.push({
        code: "custom",
        path: ["declaredMonthlyIncome"],
        message:
          "Enter an income above zero, or leave it empty until it is known.",
        input: context.value.declaredMonthlyIncome,
      });
    }
  });

/** What the form holds: text as typed, and ticks. */
export type ApplicationFormInput = z.input<typeof applicationFormSchema>;
/** What the schema turns it into: centavos, months, or null for "not entered". */
export type ApplicationFormValues = z.output<typeof applicationFormSchema>;
export type FormField = keyof ApplicationFormInput;

export const FORM_FIELDS = [
  "requestedAmount",
  "requestedTenorMonths",
  "declaredMonthlyIncome",
  "monthlyObligations",
  "consentCreditBureau",
  "consentDataProcessing",
  "consentTerms",
] as const satisfies readonly FormField[];

/** An empty form. */
export const EMPTY_FORM: ApplicationFormInput = {
  requestedAmount: "",
  requestedTenorMonths: "",
  declaredMonthlyIncome: "",
  monthlyObligations: "",
  consentCreditBureau: false,
  consentDataProcessing: false,
  consentTerms: false,
};

const moneyField = (centavos: number | null): string =>
  centavos === null ? "" : pesosForInput(centavos);

/**
 * The form for a new application: the income and obligations on file for
 * the applicant are filled in as a starting point. The officer may change
 * them, and the application stores what the officer declares.
 */
export function formForApplicant(applicant: Applicant): ApplicationFormInput {
  return {
    ...EMPTY_FORM,
    declaredMonthlyIncome: moneyField(applicant.monthlyIncomeCentavos),
    monthlyObligations: moneyField(applicant.monthlyObligationsCentavos),
  };
}

/** The form for a draft: exactly what is stored. */
export function formForApplication(
  application: Application,
): ApplicationFormInput {
  return {
    requestedAmount: moneyField(application.requestedAmountCentavos),
    requestedTenorMonths:
      application.requestedTenorMonths === null
        ? ""
        : String(application.requestedTenorMonths),
    declaredMonthlyIncome: moneyField(
      application.declaredMonthlyIncomeCentavos,
    ),
    monthlyObligations: moneyField(application.monthlyObligationsCentavos),
    consentCreditBureau: application.consentCreditBureau,
    consentDataProcessing: application.consentDataProcessing,
    consentTerms: application.consentTerms,
  };
}

/**
 * What a browser posted, as form input. A ticked box arrives as its value
 * and an unticked one does not arrive at all.
 */
export function formInputFromFormData(
  formData: FormData,
): ApplicationFormInput {
  const text = (name: string): string => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };
  return {
    requestedAmount: text("requestedAmount"),
    requestedTenorMonths: text("requestedTenorMonths"),
    declaredMonthlyIncome: text("declaredMonthlyIncome"),
    monthlyObligations: text("monthlyObligations"),
    consentCreditBureau: formData.has("consentCreditBureau"),
    consentDataProcessing: formData.has("consentDataProcessing"),
    consentTerms: formData.has("consentTerms"),
  };
}

/** The body the API takes. Null clears a value; nothing here is left out. */
export function toApiValues(values: ApplicationFormValues) {
  return {
    requestedAmountCentavos: values.requestedAmount,
    requestedTenorMonths: values.requestedTenorMonths,
    declaredMonthlyIncomeCentavos: values.declaredMonthlyIncome,
    monthlyObligationsCentavos: values.monthlyObligations,
    consentCreditBureau: values.consentCreditBureau,
    consentDataProcessing: values.consentDataProcessing,
    consentTerms: values.consentTerms,
  };
}

/** The API's name for each field, and the form's. */
const FORM_FIELD_OF: Record<string, FormField> = {
  requestedAmountCentavos: "requestedAmount",
  requestedTenorMonths: "requestedTenorMonths",
  declaredMonthlyIncomeCentavos: "declaredMonthlyIncome",
  monthlyObligationsCentavos: "monthlyObligations",
  consentCreditBureau: "consentCreditBureau",
  consentDataProcessing: "consentDataProcessing",
  consentTerms: "consentTerms",
};

export type FieldErrors = Partial<Record<FormField, string>>;

/** What the form shows after the server has answered. */
export interface ApplicationFormState {
  /** Goes up with every answer, so the form is rebuilt from each one. */
  attempt: number;
  /** About the form as a whole. */
  message: string | null;
  /** Next to the field each one concerns. */
  fieldErrors: FieldErrors;
  /** What was typed, so a refused form does not lose it. */
  values: ApplicationFormInput | null;
}

export const INITIAL_FORM_STATE: ApplicationFormState = {
  attempt: 0,
  message: null,
  fieldErrors: {},
  values: null,
};

/** The messages of a failed schema check, one per field. */
export function fieldErrorsFromSchema(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && field in EMPTY_FORM) {
      errors[field as FormField] ??= issue.message;
    }
  }
  return errors;
}

/**
 * The fields a refusal from the API is about, under the form's own names.
 * A field the form does not have (the applicant, the product) is returned
 * separately, so it can be said about the form as a whole.
 */
export function fieldErrorsFromProblem(problem: ProblemDetails): {
  fieldErrors: FieldErrors;
  other: string[];
} {
  const fieldErrors: FieldErrors = {};
  const other: string[] = [];
  for (const error of problem.errors ?? []) {
    const field = FORM_FIELD_OF[error.field];
    const text = error.messages.join(" ");
    if (field) fieldErrors[field] ??= text;
    else other.push(text);
  }
  return { fieldErrors, other };
}

/** What to say about the form as a whole for each kind of refusal. */
export function formMessage(problem: ProblemDetails): string {
  switch (problem.type) {
    case "/problems/outside-product-limits":
      return "Some values are outside what this product allows.";
    case "/problems/validation-failed":
      return "Some values are not valid.";
    case "/problems/application-incomplete":
      return "The application is incomplete.";
    case "/problems/wrong-state":
      return "This application has been submitted and can no longer be changed.";
    case "/problems/not-found":
      return "This application no longer exists.";
    case "/problems/not-permitted":
      return "Your role cannot do this.";
    case "/problems/rate-limited":
      return "Too many requests. Wait a minute and try again.";
    default:
      return "The request could not be completed. Try again in a moment.";
  }
}

/** True when the API could not be reached at all, as opposed to refusing. */
export function isUnreachable(error: unknown): boolean {
  return (
    error instanceof TypeError ||
    (error instanceof Error && error.name === "TimeoutError")
  );
}

/**
 * The state to show after a failed attempt. A refusal becomes messages; an
 * unreachable API becomes one sentence. Anything else is not ours to
 * explain (for example the redirect to sign-in when the session has ended)
 * and is thrown on.
 */
export function stateAfterFailure(
  previous: ApplicationFormState,
  values: ApplicationFormInput,
  error: unknown,
): ApplicationFormState {
  const attempt = previous.attempt + 1;
  if (error instanceof ApiProblem) {
    const { fieldErrors, other } = fieldErrorsFromProblem(error.problem);
    return {
      attempt,
      message: [formMessage(error.problem), ...other].join(" "),
      fieldErrors,
      values,
    };
  }
  if (isUnreachable(error)) {
    return {
      attempt,
      message: "The lending service did not answer. Try again in a moment.",
      fieldErrors: {},
      values,
    };
  }
  throw error;
}
