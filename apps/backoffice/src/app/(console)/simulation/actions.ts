"use server";

import { redirect } from "next/navigation";
import { isUnreachable } from "@/lib/application-form";
import { ApiProblem } from "@/lib/problems";
import { callApiAsUser } from "@/lib/session";
import {
  isCallBehaviour,
  isSimulatedService,
  type SimulatorSetting,
} from "@/lib/simulation";

/**
 * Sets how a simulated service will answer its next call. Open to every
 * signed-in user; the API checks the session.
 *
 * Both values are bound into the form by the page, but they still come back
 * from the browser, so they are not trusted: one that is not a known
 * service or behaviour is refused here and never becomes part of a path.
 */
export async function setNextCallAction(
  service: string,
  nextCall: string,
): Promise<void> {
  // Set only when the change did not go through. The page shows the
  // settings as the API holds them, which is the confirmation of one that did.
  let problem: "refused" | "unreachable" | null = null;
  if (!isSimulatedService(service) || !isCallBehaviour(nextCall)) {
    problem = "refused";
  } else {
    try {
      await callApiAsUser<SimulatorSetting>(`/api/simulation/${service}`, {
        method: "PUT",
        body: { nextCall },
      });
    } catch (error) {
      if (error instanceof ApiProblem) problem = "refused";
      else if (isUnreachable(error)) problem = "unreachable";
      else throw error;
    }
  }
  redirect(problem ? `/simulation?set=${problem}` : "/simulation");
}
