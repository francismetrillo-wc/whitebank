"use client"; // Error boundaries must be client components.

import { Button } from "@/components/ui/button";

/**
 * Shown when a page or an action fails unexpectedly. It says that something
 * failed and offers a retry. It never shows the error's own text, which may
 * contain internals; the server logs that.
 */
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main
      role="alert"
      className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 p-6"
    >
      <h1 className="text-xl font-semibold tracking-tight">
        That did not work
      </h1>
      <p className="text-sm text-muted-foreground">
        The last action was not completed. Nothing was changed. Try again, and
        if it keeps failing, check that the system is running.
      </p>
      <div>
        <Button type="button" onClick={() => retry()}>
          Try again
        </Button>
      </div>
    </main>
  );
}
