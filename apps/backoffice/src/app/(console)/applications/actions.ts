"use server";

import { redirect } from "next/navigation";
import {
  type ApplicationFormState,
  applicationFormSchema,
  fieldErrorsFromSchema,
  formInputFromFormData,
  formMessage,
  isUnreachable,
  stateAfterFailure,
  toApiValues,
} from "@/lib/application-form";
import type { Application } from "@/lib/applications";
import type { RunProblem } from "@/lib/decisions";
import { applicationApiPath } from "@/lib/lending";
import { ApiProblem } from "@/lib/problems";
import { callApiAsUser } from "@/lib/session";

/**
 * The console's side of application capture. Each action reads the form,
 * checks that what was typed is well formed, and hands it to the API. The
 * API decides everything that matters: who may do this, the product's
 * limits, whether the application is complete. A refusal comes back as
 * messages for the form.
 *
 * The ids bound into these actions come from the browser. They are not
 * trusted: one that is not shaped like an id is refused before any path is
 * built from it, and the API checks the rest against the signed-in user.
 */

/** The one product of this release. */
const PRODUCT_CODE = "PL";

/**
 * The form as typed, checked for shape. Either the values for the API, or
 * the state to show when something typed is not well formed.
 */
function readForm(previous: ApplicationFormState, formData: FormData) {
  const typed = formInputFromFormData(formData);
  const parsed = applicationFormSchema.safeParse(typed);
  if (parsed.success) {
    return { typed, values: toApiValues(parsed.data), refused: null };
  }
  const refused: ApplicationFormState = {
    attempt: previous.attempt + 1,
    message: "Some values are not valid.",
    fieldErrors: fieldErrorsFromSchema(parsed.error),
    values: typed,
  };
  return { typed, values: null, refused };
}

/** Creates a draft for the chosen applicant, then opens it. */
export async function createDraftAction(
  applicantId: string,
  previous: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const form = readForm(previous, formData);
  if (form.refused) return form.refused;

  let created: Application;
  try {
    created = await callApiAsUser<Application>("/api/applications", {
      method: "POST",
      body: { applicantId, productCode: PRODUCT_CODE, ...form.values },
    });
  } catch (error) {
    return stateAfterFailure(previous, form.typed, error);
  }
  redirect(`/applications/${created.id}?saved=1`);
}

/**
 * Saves a draft. With the "review" button it then goes on to the
 * confirmation page, so what is confirmed is what was just saved.
 */
export async function saveDraftAction(
  applicationId: string,
  previous: ApplicationFormState,
  formData: FormData,
): Promise<ApplicationFormState> {
  const form = readForm(previous, formData);
  if (form.refused) return form.refused;

  let apiPath: string;
  try {
    apiPath = applicationApiPath(applicationId);
    await callApiAsUser<Application>(apiPath, {
      method: "PATCH",
      body: form.values,
    });
  } catch (error) {
    return stateAfterFailure(previous, form.typed, error);
  }
  // The console's address for an application mirrors the API's.
  const page = apiPath.replace(/^\/api/, "");
  redirect(
    formData.get("intent") === "review" ? `${page}/submit` : `${page}?saved=1`,
  );
}

/** What the confirmation page shows when a submission is refused. */
export interface SubmitState {
  message: string | null;
  /** What is missing or wrong, one sentence each, as the API put it. */
  items: string[];
}

/**
 * Submits the application. Only ever reached from the confirmation page.
 * It takes nothing from the form: the application submitted is the one
 * stored, which the officer has just been shown.
 */
export async function submitApplicationAction(
  applicationId: string,
): Promise<SubmitState> {
  let page: string | null = null;
  try {
    const apiPath = applicationApiPath(applicationId);
    page = apiPath.replace(/^\/api/, "");
    await callApiAsUser<Application>(`${apiPath}/submit`, { method: "POST" });
  } catch (error) {
    if (error instanceof ApiProblem) {
      // No longer a draft: it was submitted already, for example by a second
      // press of the button. Show the application instead of claiming that
      // nothing happened.
      if (page && error.problem.type === "/problems/wrong-state") {
        redirect(page);
      }
      // The service failed part of the way. An application is submitted and
      // then decided, so it may be submitted and not decided, or not
      // submitted at all. Only the application's own page knows which: show
      // it, and claim neither.
      if (page && error.problem.status >= 500) {
        redirect(`${page}?submit=failed`);
      }
      const ruleNotMet = error.problem.status === 422;
      return {
        message: ruleNotMet
          ? `${formMessage(error.problem)} Nothing was submitted. It is still a draft.`
          : formMessage(error.problem),
        items: (error.problem.errors ?? []).flatMap((item) => item.messages),
      };
    }
    if (isUnreachable(error)) {
      return {
        message:
          "The lending service did not answer, so it is not known whether the application was submitted. Open the application to check.",
        items: [],
      };
    }
    throw error;
  }
  redirect(`${page}?submitted=1`);
}

/**
 * Runs the decision for an application: one whose decision did not run when
 * it was submitted, or was made without a service. Whether that is allowed
 * is the API's to say, each time. However the request ends, the officer is
 * shown the application as it now is, with one sentence about what
 * happened.
 */
export async function runDecisionAction(applicationId: string): Promise<void> {
  let apiPath: string;
  try {
    apiPath = applicationApiPath(applicationId);
  } catch {
    // Not shaped like an id: there is no application page to go back to.
    redirect("/applications");
  }
  const page = apiPath.replace(/^\/api/, "");

  // Set only when the run did not go through. A run that worked needs no
  // word from the address: the page shows the decision it produced.
  let problem: RunProblem | null = null;
  try {
    await callApiAsUser<Application>(`${apiPath}/decision`, { method: "POST" });
  } catch (error) {
    if (error instanceof ApiProblem) {
      const { status, type } = error.problem;
      if (type === "/problems/wrong-state") problem = "refused";
      else if (status >= 500) problem = "failed";
      // Not found, or not this role's to do: the application's page says so.
      else redirect(page);
    } else if (isUnreachable(error)) {
      problem = "unreachable";
    } else {
      throw error;
    }
  }
  redirect(problem ? `${page}?run=${problem}` : page);
}
