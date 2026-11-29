import { z } from "zod";
import { pesoAmount, wholeMonths } from "./application-form";
import { pesosForInput } from "./pesos";
import type { ProblemDetails } from "./problems";

/**
 * The three forms of a review: a loan officer's recommendation, and an
 * approver's decline and return. Each has one Zod schema, which runs in the
 * browser through react-hook-form and again in the server action.
 *
 * The schemas check only that what was typed is well formed. Whether the
 * terms are allowed, and whether a reason is needed, are lending rules, and
 * lending rules live in the API.
 */

const NOTE_TOO_SHORT = "Write at least 10 characters.";
const NOTE_TOO_LONG = "Write at most 500 characters.";

/** Text a person writes to explain themselves: 10 to 500 characters. */
const words = z.string().trim().min(10, NOTE_TOO_SHORT).max(500, NOTE_TOO_LONG);

export const recommendFormSchema = z
  .object({
    outcome: z.enum(["APPROVE", "DECLINE"], "Choose approval or decline."),
    amount: pesoAmount("120,000"),
    tenorMonths: wholeMonths,
    /** Empty when no reason is given. The API says when one is needed. */
    reasonCode: z.string().trim(),
    rationale: z.string().trim().max(500, NOTE_TOO_LONG),
  })
  .check((context) => {
    const form = context.value;
    if (form.outcome === "APPROVE") {
      if (form.amount === null) {
        context.issues.push({
          code: "custom",
          path: ["amount"],
          message: "Enter the amount to recommend.",
          input: form.amount,
        });
      }
      if (form.tenorMonths === null) {
        context.issues.push({
          code: "custom",
          path: ["tenorMonths"],
          message: "Enter the tenor to recommend.",
          input: form.tenorMonths,
        });
      }
      // Nothing is not a recommendation. The API refuses it too, in the
      // words of its own field names; here it is said plainly. Whether an
      // amount or a tenor is allowed is still the API's to say.
      if (form.amount === 0) {
        context.issues.push({
          code: "custom",
          path: ["amount"],
          message: "Enter an amount above zero.",
          input: form.amount,
        });
      }
      if (form.tenorMonths === 0) {
        context.issues.push({
          code: "custom",
          path: ["tenorMonths"],
          message: "Enter a tenor of at least one month.",
          input: form.tenorMonths,
        });
      }
    }
    if (form.rationale !== "" && form.rationale.length < 10) {
      context.issues.push({
        code: "custom",
        path: ["rationale"],
        message: NOTE_TOO_SHORT,
        input: form.rationale,
      });
    }
  });

export type RecommendFormInput = z.input<typeof recommendFormSchema>;
export type RecommendFormValues = z.output<typeof recommendFormSchema>;

export const declineFormSchema = z.object({
  reasonCode: z.string().trim().min(1, "Choose a reason."),
  note: words,
});
export type DeclineFormInput = z.input<typeof declineFormSchema>;

export const returnFormSchema = z.object({ note: words });
export type ReturnFormInput = z.input<typeof returnFormSchema>;

/**
 * What the browser checks before an approver's act is sent, for each act.
 * The form always has the same two fields behind it; a return does not use
 * the reason, and approving and escalating use neither.
 */
const nothingToCheck = z.object({ reasonCode: z.string(), note: z.string() });
export const ACT_FORM_SCHEMAS = {
  approve: nothingToCheck,
  escalate: nothingToCheck,
  decline: declineFormSchema,
  return: returnFormSchema.extend({ reasonCode: z.string() }),
};
export type ActFormInput = z.input<typeof nothingToCheck>;

/**
 * The recommendation form as it opens: approval at the terms the system
 * recommended, or at the terms applied for when it recommended none. The
 * officer changes what they disagree with.
 */
export function recommendFormFor(application: {
  requestedAmountCentavos: number | null;
  requestedTenorMonths: number | null;
  decision: {
    recommendedTerms: { amountCentavos: number; tenorMonths: number } | null;
  } | null;
}): RecommendFormInput {
  const system = application.decision?.recommendedTerms ?? null;
  const amount = system?.amountCentavos ?? application.requestedAmountCentavos;
  const tenor = system?.tenorMonths ?? application.requestedTenorMonths;
  return {
    outcome: "APPROVE",
    amount: amount === null ? "" : pesosForInput(amount),
    tenorMonths: tenor === null ? "" : String(tenor),
    reasonCode: "",
    rationale: "",
  };
}

/** What a browser posted, as text. A field that did not arrive is empty. */
export function textFields<Name extends string>(
  formData: FormData,
  names: readonly Name[],
): Record<Name, string> {
  const fields = {} as Record<Name, string>;
  for (const name of names) {
    const value = formData.get(name);
    fields[name] = typeof value === "string" ? value : "";
  }
  return fields;
}

export const RECOMMEND_FIELDS = [
  "outcome",
  "amount",
  "tenorMonths",
  "reasonCode",
  "rationale",
] as const;

/**
 * The body the API takes for a recommendation. A decline carries no terms,
 * whatever is still typed in the fields. A reason and a rationale are sent
 * only when given. Nothing here says whether it is an override: the API
 * works that out.
 */
export function toRecommendation(values: RecommendFormValues) {
  return {
    outcome: values.outcome,
    ...(values.outcome === "APPROVE"
      ? {
          amountCentavos: values.amount,
          tenorMonths: values.tenorMonths,
        }
      : {}),
    ...(values.reasonCode === "" ? {} : { reasonCode: values.reasonCode }),
    ...(values.rationale === "" ? {} : { rationale: values.rationale }),
  };
}

/** What a review form shows after the server has answered. */
export interface ReviewFormState {
  /** Goes up with every answer, so the form is rebuilt from each one. */
  attempt: number;
  /** About the form as a whole. */
  message: string | null;
  /** Next to the field each one concerns, under the form's own names. */
  fieldErrors: Record<string, string>;
  /** What was typed, so a refused form does not lose it. */
  values: Record<string, string> | null;
}

export const INITIAL_REVIEW_FORM_STATE: ReviewFormState = {
  attempt: 0,
  message: null,
  fieldErrors: {},
  values: null,
};

/** The messages of a failed schema check, one per field. */
export function fieldErrorsFromIssues(
  error: z.ZodError,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string") errors[field] ??= issue.message;
  }
  return errors;
}

/** The API's name for each field, and the form's. */
const FORM_FIELD_OF: Record<string, string> = {
  outcome: "outcome",
  amountCentavos: "amount",
  tenorMonths: "tenorMonths",
  reasonCode: "reasonCode",
  rationale: "rationale",
  note: "note",
};

/**
 * The fields a refusal from the API is about, under the form's own names.
 * Anything about a field the form does not have is returned separately, to
 * be said about the form as a whole.
 */
export function reviewFieldErrors(problem: ProblemDetails): {
  fieldErrors: Record<string, string>;
  other: string[];
} {
  const fieldErrors: Record<string, string> = {};
  const other: string[] = [];
  for (const error of problem.errors ?? []) {
    const field = FORM_FIELD_OF[error.field];
    const text = error.messages.join(" ");
    if (field) fieldErrors[field] ??= text;
    else other.push(text);
  }
  return { fieldErrors, other };
}

/** What to say about a review form as a whole, for each refusal of what was typed. */
export function reviewFormMessage(problem: ProblemDetails): string {
  switch (problem.type) {
    case "/problems/override-reason-required":
      return "A reason and a rationale are needed, because this differs from the system's recommendation.";
    case "/problems/terms-not-allowed":
      return "These terms cannot be recommended.";
    case "/problems/validation-failed":
      return "Some values are not valid.";
    case "/problems/rate-limited":
      return "Too many requests. Wait a minute and try again.";
    default:
      return "The request could not be completed. Try again in a moment.";
  }
}

/**
 * Whether a refusal is about what was typed, and so belongs on the form. A
 * refusal about the application itself (it has changed, it is above the
 * caller's authority, it is not theirs to act on) is shown on the
 * application's page instead, which shows how things now stand.
 */
export function isAboutTheForm(problem: ProblemDetails): boolean {
  return (
    problem.status === 400 || problem.status === 422 || problem.status === 429
  );
}
