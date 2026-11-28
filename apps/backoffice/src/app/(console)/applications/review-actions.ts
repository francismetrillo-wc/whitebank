"use server";

import { redirect } from "next/navigation";
import { isUnreachable } from "@/lib/application-form";
import { applicationApiPath } from "@/lib/lending";
import { ApiProblem } from "@/lib/problems";
import { isApproverAct, reviewProblemOf } from "@/lib/review";
import {
  declineFormSchema,
  fieldErrorsFromIssues,
  isAboutTheForm,
  RECOMMEND_FIELDS,
  recommendFormSchema,
  returnFormSchema,
  reviewFieldErrors,
  type ReviewFormState,
  reviewFormMessage,
  textFields,
  toRecommendation,
} from "@/lib/review-form";
import { callApiAsUser } from "@/lib/session";

/**
 * The console's side of a review. Each action reads the form, checks that
 * what was typed is well formed, and hands it to the API. The API decides
 * everything that matters: whether the terms are allowed, whether this is
 * an override, whether the caller has the authority, and whether they made
 * the recommendation themselves.
 *
 * How an action ends:
 * - It worked: the user is shown the application, read again. The address
 *   says nothing, because an address must not be able to claim an act.
 * - What was typed was refused: the form is shown again with the messages.
 * - The application itself stood in the way (it changed, it is above the
 *   caller's authority, it is the caller's own recommendation): the user is
 *   shown the application with one sentence saying so.
 *
 * The ids bound into these actions come from the browser and are not
 * trusted: one that is not shaped like an id never becomes part of a path.
 */

/** The application's API path and page, or nowhere to go but the start. */
function pathsOf(applicationId: string): { apiPath: string; page: string } {
  let apiPath: string;
  try {
    apiPath = applicationApiPath(applicationId);
  } catch {
    // Not shaped like an id: there is no application page to go back to.
    redirect("/");
  }
  return { apiPath, page: apiPath.replace(/^\/api/, "") };
}

/** What a form shows when what was typed is not well formed. */
const notValid = (
  previous: ReviewFormState,
  typed: Record<string, string>,
  fieldErrors: Record<string, string>,
): ReviewFormState => ({
  attempt: previous.attempt + 1,
  message: "Some values are not valid.",
  fieldErrors,
  values: typed,
});

/**
 * After the API did not do what was asked. A refusal of what was typed
 * comes back as the form's state. Anything else sends the user to the
 * application's page, where the refusal is said in one sentence beside the
 * application as it now is.
 */
function afterFailure(
  error: unknown,
  page: string,
  previous: ReviewFormState,
  typed: Record<string, string>,
): ReviewFormState {
  if (error instanceof ApiProblem) {
    const { problem } = error;
    if (isAboutTheForm(problem)) {
      const { fieldErrors, other } = reviewFieldErrors(problem);
      return {
        attempt: previous.attempt + 1,
        message: [reviewFormMessage(problem), ...other].join(" "),
        fieldErrors,
        values: typed,
      };
    }
    // Not found: the application's own page says so.
    if (problem.status === 404) redirect(page);
    redirect(`${page}?review=${reviewProblemOf(problem)}`);
  }
  if (isUnreachable(error)) redirect(`${page}?review=unreachable`);
  throw error;
}

/** A loan officer's recommendation on a referred application. */
export async function recommendAction(
  applicationId: string,
  previous: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  const { apiPath, page } = pathsOf(applicationId);
  const typed = textFields(formData, RECOMMEND_FIELDS);
  const parsed = recommendFormSchema.safeParse(typed);
  if (!parsed.success) {
    return notValid(previous, typed, fieldErrorsFromIssues(parsed.error));
  }

  try {
    await callApiAsUser(`${apiPath}/recommendation`, {
      method: "POST",
      body: toRecommendation(parsed.data),
    });
  } catch (error) {
    return afterFailure(error, page, previous, typed);
  }
  redirect(page);
}

/**
 * An approver's act: approve, decline, return or escalate. A decline carries
 * a reason and a note, a return a note; the other two carry nothing.
 */
export async function approverAction(
  applicationId: string,
  act: string,
  previous: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  const { apiPath, page } = pathsOf(applicationId);
  // The act is bound in by the page, but still comes back from the browser.
  if (!isApproverAct(act)) redirect(page);

  let typed: Record<string, string> = {};
  let body: object | undefined;
  if (act === "decline") {
    typed = textFields(formData, ["reasonCode", "note"] as const);
    const parsed = declineFormSchema.safeParse(typed);
    if (!parsed.success) {
      return notValid(previous, typed, fieldErrorsFromIssues(parsed.error));
    }
    body = parsed.data;
  } else if (act === "return") {
    typed = textFields(formData, ["note"] as const);
    const parsed = returnFormSchema.safeParse(typed);
    if (!parsed.success) {
      return notValid(previous, typed, fieldErrorsFromIssues(parsed.error));
    }
    body = parsed.data;
  }

  try {
    await callApiAsUser(`${apiPath}/${act}`, { method: "POST", body });
  } catch (error) {
    return afterFailure(error, page, previous, typed);
  }
  redirect(page);
}
