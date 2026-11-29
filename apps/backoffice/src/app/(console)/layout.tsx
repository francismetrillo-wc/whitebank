import Link from "next/link";
import { Suspense } from "react";
import { ConsoleNav } from "@/components/console-nav";
import { EditionMark } from "@/components/edition-mark";
import { LiveUpdatesForStaff } from "@/components/live-updates-for-staff";
import { SignedInOnly } from "@/components/signed-in-only";
import {
  SignedInUser,
  SignedInUserPlaceholder,
} from "@/components/signed-in-user";
import { Badge } from "@/components/ui/badge";

/**
 * The frame around every page a signed-in staff member sees. The product
 * name and the "simulated" marker are sent immediately; everything else
 * waits for the session, because it depends on who is signed in.
 */
export default function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* On a narrow screen the name, the marker and the links do not
              fit on one line: they wrap, so the page never scrolls sideways. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Link
              href="/"
              className="font-semibold tracking-tight whitespace-nowrap"
            >
              WhiteBank Lending
            </Link>
            <Badge variant="outline" title="No real provider is ever called">
              Simulated services
            </Badge>
            {/* The API's to say, so it waits for the API. Nothing in edition 1.0. */}
            <Suspense fallback={null}>
              <EditionMark />
            </Suspense>
            {/* Depends on who is signed in, so it waits for the session. */}
            <Suspense fallback={null}>
              <ConsoleNav />
            </Suspense>
          </div>
          <Suspense fallback={<SignedInUserPlaceholder />}>
            <SignedInUser />
          </Suspense>
        </div>
      </header>
      {/* Edition 2.0: a change in lending is shown without a reload.
          Nothing in edition 1.0. It draws nothing either way. */}
      <Suspense fallback={null}>
        <LiveUpdatesForStaff />
      </Suspense>
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-6">
        {/* No page is rendered until the API has accepted the session. */}
        <Suspense fallback={<PagePlaceholder />}>
          <SignedInOnly>{children}</SignedInOnly>
        </Suspense>
      </div>
    </div>
  );
}

function PagePlaceholder() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <div className="h-16 w-full animate-pulse rounded bg-muted" />
      <div className="h-40 w-full animate-pulse rounded bg-muted" />
    </div>
  );
}
