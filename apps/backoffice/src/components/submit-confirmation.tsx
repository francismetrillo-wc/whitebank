"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { SubmitState } from "@/app/(console)/applications/actions";
import { Button } from "@/components/ui/button";

const NOTHING_REFUSED: SubmitState = { message: null, items: [] };

/**
 * The one button that submits an application, and the way back. If the
 * submission does not go through, what the server action reports is shown
 * here, word for word: only the action knows whether anything was submitted.
 */
export function SubmitConfirmation({
  action,
  backHref,
}: {
  action: (state: SubmitState, formData: FormData) => Promise<SubmitState>;
  backHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, NOTHING_REFUSED);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.message && (
        <div
          role="alert"
          data-testid="submit-refusal"
          className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <p className="font-medium">{state.message}</p>
          {state.items.length > 0 && (
            <ul className="mt-2 list-disc pl-5">
              {state.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Submitting…" : "Confirm and submit"}
        </Button>
        <Button asChild variant="outline">
          <Link href={backHref}>Back to the draft</Link>
        </Button>
      </div>
    </form>
  );
}
