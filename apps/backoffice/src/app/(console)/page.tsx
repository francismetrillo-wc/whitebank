import { Suspense } from "react";
import {
  SystemStatusCard,
  SystemStatusSkeleton,
} from "@/components/system-status";
import { formatCentavos } from "@/lib/format";
import { getCurrentUser } from "@/lib/session";
import { roleLabel } from "@/lib/staff";

export default function HomePage() {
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

  return (
    <header className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold tracking-tight">
        Welcome, {user.fullName}
      </h1>
      <p data-testid="welcome-role" className="text-sm text-muted-foreground">
        You are signed in as {roleLabel(user.role).toLowerCase()}
        {user.authorityLimitCentavos !== null &&
          `, with authority to approve up to ${formatCentavos(user.authorityLimitCentavos)}`}
        .
      </p>
    </header>
  );
}
