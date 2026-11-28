import { SimulationNotice } from "@/components/simulation-notice";

/**
 * What every page shown to a signed-in user is wrapped in: the notice that
 * a simulated failure is armed, then the page itself. A test checks that
 * every page under the console uses it, so a new page cannot leave it out.
 */
export function ConsolePage({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SimulationNotice />
      {children}
    </>
  );
}
