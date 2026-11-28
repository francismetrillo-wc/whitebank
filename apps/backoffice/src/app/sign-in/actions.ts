"use server";

import { redirect } from "next/navigation";
import { callApi } from "@/lib/api";
import { ApiProblem, signInMessage } from "@/lib/problems";
import {
  clearSessionToken,
  readSessionToken,
  storeSessionToken,
} from "@/lib/session";
import type { StaffUser } from "@/lib/staff";

/** What the sign-in form shows after a failed attempt. */
export interface SignInState {
  error: string | null;
  /** Given back so the form does not lose what was typed. Never the password. */
  username: string;
}

interface SignInResponse {
  token: string;
  expiresAt: string;
  user: StaffUser;
}

export async function signInAction(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  let session: SignInResponse;
  try {
    // The API checks the credentials. Nothing is decided here.
    session = await callApi<SignInResponse>("/api/auth/sign-in", {
      method: "POST",
      body: { username, password },
    });
  } catch (error) {
    if (error instanceof ApiProblem) {
      return { error: signInMessage(error.problem), username };
    }
    return {
      error: "The sign-in service did not answer. Try again in a moment.",
      username,
    };
  }

  await storeSessionToken(session.token, new Date(session.expiresAt));
  redirect("/");
}

export async function signOutAction(): Promise<void> {
  const token = await readSessionToken();
  if (token) {
    try {
      await callApi<null>("/api/auth/sign-out", { method: "POST", token });
    } catch (error) {
      // 401 means the API no longer knows this session: it is already over.
      const alreadyOver =
        error instanceof ApiProblem && error.problem.status === 401;
      // Anything else means the session may still be alive on the server.
      // Keep the cookie and say so, instead of telling the user they are
      // signed out when they are not.
      if (!alreadyOver) {
        throw new Error("Sign-out did not complete. Try again.");
      }
    }
  }
  await clearSessionToken();
  redirect("/sign-in");
}
