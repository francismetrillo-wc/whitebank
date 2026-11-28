import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Shown when the API has refused the signed-in user's role. The page gets
 * no data in that case, so there is nothing here but the notice.
 */
export function RoleNotice({ what }: { what: string }) {
  return (
    <main
      data-testid="role-notice"
      className="flex max-w-xl flex-col gap-4 rounded-lg border p-6"
    >
      <h1 className="text-xl font-semibold tracking-tight">
        Your role cannot see {what}
      </h1>
      <p className="text-sm text-muted-foreground">
        The lending service refused this request for your role. If you need
        this access, ask for the role that has it.
      </p>
      <div>
        <Button asChild variant="outline">
          <Link href="/">Back to the start page</Link>
        </Button>
      </div>
    </main>
  );
}

/** Shown when the API says there is nothing at this address. */
export function NotFoundNotice() {
  return (
    <main
      data-testid="not-found-notice"
      className="flex max-w-xl flex-col gap-4 rounded-lg border p-6"
    >
      <h1 className="text-xl font-semibold tracking-tight">
        Nothing was found at this address
      </h1>
      <p className="text-sm text-muted-foreground">
        There is nothing here for you to open. The address may have been
        mistyped, or it is not yours to see.
      </p>
      <div>
        <Button asChild variant="outline">
          <Link href="/">Back to the start page</Link>
        </Button>
      </div>
    </main>
  );
}

/**
 * The notice for a page whose request did not end with data: the role may
 * not see it, or it does not exist.
 */
export function PageNotice({
  state,
  what,
}: {
  state: "not-permitted" | "not-found";
  /** What the role cannot see, for example "applications". */
  what: string;
}) {
  return state === "not-permitted" ? (
    <RoleNotice what={what} />
  ) : (
    <NotFoundNotice />
  );
}
