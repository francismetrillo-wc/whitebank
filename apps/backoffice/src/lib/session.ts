import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { type ApiCall, callApi } from "./api";
import { ApiProblem } from "./problems";
import type { StaffUser } from "./staff";

/**
 * The console's side of a session.
 *
 * Sign-in gets a token from the API and keeps it in a cookie the browser's
 * scripts cannot read (httpOnly). Every later call to the API is made by the
 * Next.js server, which reads the cookie and sends the token along. The API
 * decides whether the token is valid and what its user may do; nothing here
 * is a permission check.
 */
export const SESSION_COOKIE = "wb_session";

export async function readSessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/** Only callable from a server action: cookies cannot be set while a page renders. */
export async function storeSessionToken(
  token: string,
  expiresAt: Date,
): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Sent over HTTPS only, unless explicitly switched off for the plain-HTTP
    // local run. It never depends on anything a request can claim.
    secure: process.env.SESSION_COOKIE_SECURE !== "false",
    path: "/",
    expires: expiresAt,
  });
}

/** Only callable from a server action. */
export async function clearSessionToken(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/**
 * Calls the API as the signed-in user. With no session, or one the API no
 * longer accepts, the visitor is sent to the sign-in page. Every page that
 * shows lending data fetches it through this, so no data reaches a page
 * without a session the API has just accepted.
 */
export async function callApiAsUser<T>(
  path: string,
  call: Omit<ApiCall, "token"> = {},
): Promise<T> {
  const token = await readSessionToken();
  if (!token) redirect("/sign-in");

  try {
    return await callApi<T>(path, { ...call, token });
  } catch (error) {
    if (error instanceof ApiProblem && error.problem.status === 401) {
      redirect("/sign-in");
    }
    throw error;
  }
}

/** The signed-in user. Asked once per request, however many components need it. */
export const getCurrentUser = cache(
  (): Promise<StaffUser> => callApiAsUser<StaffUser>("/api/auth/me"),
);
