import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { demoHints } from "@/lib/staff";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-muted-foreground">
          WhiteBank Lending
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-sm text-muted-foreground">
          Staff console. Every external service behind it is simulated.
        </p>
      </header>

      <Suspense fallback={<FormPlaceholder />}>
        <SignInWithHints />
      </Suspense>
    </main>
  );
}

/**
 * Reads DEMO_PASSWORD_HINT when the request arrives, so the same image shows
 * the demo accounts in the local run and nothing in a shared copy.
 */
async function SignInWithHints() {
  await connection();
  return <SignInForm demo={demoHints(process.env.DEMO_PASSWORD_HINT)} />;
}

function FormPlaceholder() {
  return (
    <div aria-busy="true" className="flex flex-col gap-5">
      <div className="h-9 w-full animate-pulse rounded bg-muted" />
      <div className="h-9 w-full animate-pulse rounded bg-muted" />
      <div className="h-9 w-full animate-pulse rounded bg-muted" />
    </div>
  );
}
