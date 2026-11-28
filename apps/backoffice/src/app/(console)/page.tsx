import { ConsolePage } from "@/components/console-page";
import Link from "next/link";
import { Suspense } from "react";
import {
  SystemStatusCard,
  SystemStatusSkeleton,
} from "@/components/system-status";
import { Button } from "@/components/ui/button";
import { formatCentavos } from "@/lib/format";
import { workFor } from "@/lib/navigation";
import { getCurrentUser } from "@/lib/session";
import { roleLabel } from "@/lib/staff";

function HomePage() {
  return (
    <main className="flex flex-col gap-6">
      <Suspense
        fallback={
          <div
            aria-busy="true"
            className="h-16 w-full animate-pulse rounded bg-muted"
          />
        }
      >
        <Welcome />
      </Suspense>

      {/* Fetched on every request and streamed in. */}
      <Suspense fallback={<SystemStatusSkeleton />}>
        <SystemStatusCard />
      </Suspense>
    </main>
  );
}

async function Welcome() {
  // Also what keeps this page for signed-in staff only: no session, no page.
  const user = await getCurrentUser();
  const links = workFor(user.role);

  return (
    <header className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome, {user.fullName}
        </h1>
        <p data-testid="welcome-role" className="text-sm text-muted-foreground">
          You are signed in as {roleLabel(user.role).toLowerCase()}
          {user.authorityLimitCentavos !== null &&
            `, with authority to approve up to ${formatCentavos(user.authorityLimitCentavos)}`}
          .
        </p>
      </div>
      {links.length > 0 ? (
        <div className="flex flex-wrap gap-3">
          {links.map((link) => (
            <Button key={link.href} asChild>
              <Link href={link.href}>{link.label}</Link>
            </Button>
          ))}
        </div>
      ) : (
        <p data-testid="nothing-yet" className="text-sm text-muted-foreground">
          There is nothing for your role to do yet. Your work arrives with the
          next parts of the system.
        </p>
      )}
    </header>
  );
}

/** The page as it is served: the armed-failure notice, then the page. */
export default function Page() {
  return (
    <ConsolePage>
      <HomePage />
    </ConsolePage>
  );
}
