import { Suspense } from "react";
import {
  SystemStatusCard,
  SystemStatusSkeleton,
} from "@/components/system-status";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-6 sm:p-10">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-muted-foreground">
          WhiteBank Lending
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">Staff console</h1>
        <p className="text-sm text-muted-foreground">
          Personal loans, from application to booking.
        </p>
      </header>

      {/* The status is fetched on every request and streams in; the heading above is sent immediately. */}
      <Suspense fallback={<SystemStatusSkeleton />}>
        <SystemStatusCard />
      </Suspense>
    </main>
  );
}
