import { Suspense } from "react";
import { PagePlaceholder } from "@/components/page-placeholder";
import { SimulationNotice } from "@/components/simulation-notice";

/**
 * What every page shown to a signed-in user is wrapped in: the notice that
 * a simulated failure is armed, then the page itself. A test checks that
 * every page under the console uses it, so a new page cannot leave it out.
 *
 * The placeholder is here, in the page, and not only in the frame around
 * it: the frame is chosen after the API has said which edition this is, so
 * a placeholder inside the frame cannot be shown before that answer. One
 * that belongs to the page is shown at once when a user moves to it.
 */
export function ConsolePage({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PagePlaceholder />}>
      <SimulationNotice />
      {children}
    </Suspense>
  );
}
