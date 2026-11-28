"use server";

import { redirect } from "next/navigation";
import { isUnreachable } from "@/lib/application-form";
import type { Application } from "@/lib/applications";
import { applicationApiPath } from "@/lib/lending";
import type { OfferProblem } from "@/lib/offers";
import { ApiProblem } from "@/lib/problems";
import { callApiAsUser } from "@/lib/session";

/**
 * Edition 2.0. Asks the API to prepare the offer of an approved
 * application that has none. The API decides whether this user may and
 * whether the application is one it can be prepared for; this only asks,
 * and then shows the application as it now is.
 *
 * A preparation that the outside services let down is not a failure of the
 * request: the API answers with the application, still approved, and the
 * page says why there is no offer.
 */
export async function prepareOfferAction(applicationId: string): Promise<void> {
  let apiPath: string;
  try {
    apiPath = applicationApiPath(applicationId);
  } catch {
    // Not shaped like an id: there is no application page to go back to.
    redirect("/applications");
  }
  const page = apiPath.replace(/^\/api/, "");

  let problem: OfferProblem | null = null;
  try {
    await callApiAsUser<Application>(`${apiPath}/offer`, { method: "POST" });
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
  redirect(problem ? `${page}?offer=${problem}` : page);
}
