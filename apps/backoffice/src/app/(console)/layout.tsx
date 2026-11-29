import { Suspense } from "react";
import { ConsoleShell } from "@/components/console-shell";
import { PagePlaceholder } from "@/components/page-placeholder";
import { SignedInOnly } from "@/components/signed-in-only";

/**
 * The frame around every page a signed-in staff member sees. Which frame
 * it is depends on the edition the API states, so it waits for the API's
 * health answer; the page inside waits for the session.
 */
export default function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<FramePlaceholder />}>
      <ConsoleShell>
        {/* No page is rendered until the API has accepted the session. */}
        <Suspense fallback={<PagePlaceholder />}>
          <SignedInOnly>{children}</SignedInOnly>
        </Suspense>
      </ConsoleShell>
    </Suspense>
  );
}

/** Before the API has said which edition this is: nothing to mislead. */
function FramePlaceholder() {
  return <div aria-busy="true" className="flex min-h-full flex-1 flex-col" />;
}
