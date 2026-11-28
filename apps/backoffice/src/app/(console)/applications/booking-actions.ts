"use server";

import { redirect } from "next/navigation";
import { isUnreachable } from "@/lib/application-form";
import {
  BOOKING_ROUTES,
  type BookingProblem,
  bookingProblemOf,
  isBookingAct,
} from "@/lib/bookings";
import { applicationApiPath } from "@/lib/lending";
import { ApiProblem } from "@/lib/problems";
import { callApiAsUser } from "@/lib/session";

/**
 * A booking act: submit an approved application for booking, check a
 * pending booking (which books the loan), or retry a failed one. None of
 * them carries anything, so there is nothing to check here: the API decides
 * whether this user may take the act on this application now.
 *
 * How it ends:
 * - The API took the act: the user is shown the application, read again.
 *   That includes a check or a retry whose booking failed: the API answers
 *   with the application, and the page says "Booking failed" from what the
 *   application now holds. The address says nothing, because an address
 *   must not be able to claim an act.
 * - The API refused or failed: the user is shown the application with one
 *   sentence saying that the act did not go through.
 *
 * The id and the act bound into this action come from the browser and are
 * not trusted: neither becomes part of a path unless it is well formed.
 */
export async function bookingAction(
  applicationId: string,
  act: string,
): Promise<void> {
  let apiPath: string;
  try {
    apiPath = applicationApiPath(applicationId);
  } catch {
    // Not shaped like an id: there is no application page to go back to.
    redirect("/");
  }
  const page = apiPath.replace(/^\/api/, "");
  if (!isBookingAct(act)) redirect(page);

  // Set only when the act did not go through.
  let problem: BookingProblem | "not-found" | null = null;
  try {
    await callApiAsUser(`${apiPath}/${BOOKING_ROUTES[act]}`, {
      method: "POST",
    });
  } catch (error) {
    if (error instanceof ApiProblem) {
      problem =
        error.problem.status === 404
          ? "not-found"
          : bookingProblemOf(error.problem);
    } else if (isUnreachable(error)) {
      problem = "unreachable";
    } else {
      throw error;
    }
  }
  // Not found: the application's own page says so.
  redirect(
    problem && problem !== "not-found" ? `${page}?booking=${problem}` : page,
  );
}
