"use server";

import { redirect } from "next/navigation";
import { isUnreachable } from "@/lib/application-form";
import type { Application } from "@/lib/applications";
import { applicationApiPath } from "@/lib/lending";
import { ApiProblem } from "@/lib/problems";
import { callApiAsUser } from "@/lib/session";
import type { StatementProblem } from "@/lib/statements";

/**
 * Edition 2.0. The two acts about a borrower's bank statements: a loan
 * officer asks for them, and runs again an analysis that was not
 * available. Neither carries anything, so there is nothing to check here:
 * the API decides whether this user may do it on this application now.
 *
 * How each ends: the user is shown the application, read again. When the
 * API took the act the address says nothing, because an address must not
 * be able to claim an act; the page shows the request, or the analysis,
 * from what the application now holds. When it did not, the address
 * carries one word and the page says why.
 *
 * The id bound into these actions comes from the browser and is not
 * trusted: it becomes part of a path only when it is shaped like an id.
 */
async function statementAct(
  applicationId: string,
  route: "statement-request" | "statement-analysis",
): Promise<void> {
  let apiPath: string;
  try {
    apiPath = applicationApiPath(applicationId);
  } catch {
    // Not shaped like an id: there is no application page to go back to.
    redirect("/applications");
  }
  const page = apiPath.replace(/^\/api/, "");

  let problem: StatementProblem | null = null;
  try {
    await callApiAsUser<Application>(`${apiPath}/${route}`, {
      method: "POST",
    });
  } catch (error) {
    if (error instanceof ApiProblem) {
      const { status, type } = error.problem;
      if (type === "/problems/wrong-state") problem = "refused";
      else if (type === "/problems/service-unavailable")
        problem = "unavailable";
      else if (status >= 500) problem = "failed";
      // Not found, or not this role's to do: the application's page says so.
      else redirect(page);
    } else if (isUnreachable(error)) {
      problem = "unreachable";
    } else {
      throw error;
    }
  }
  redirect(problem ? `${page}?statements=${problem}` : page);
}

/** Asks the borrower for the last three months of bank statements. */
export async function requestStatementsAction(
  applicationId: string,
): Promise<void> {
  await statementAct(applicationId, "statement-request");
}

/** Runs again an analysis that was not available. */
export async function runStatementAnalysisAction(
  applicationId: string,
): Promise<void> {
  await statementAct(applicationId, "statement-analysis");
}
