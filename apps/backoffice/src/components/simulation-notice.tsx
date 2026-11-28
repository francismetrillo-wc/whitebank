import Link from "next/link";
import { simulatorSettingsForNotice } from "@/lib/lending";
import { armedSentences } from "@/lib/simulation";

/**
 * Says, on every page, that a simulated failure is armed. Without it a
 * referral caused by an armed outage would look like the system's own
 * doing, to whoever did not arm it.
 *
 * It is part of each page and not of the layout around them: a layout is
 * drawn once and kept while the user moves between pages, so a notice there
 * would stay after the failure was used up, or not appear after it was
 * armed. A page is drawn again every time it is opened.
 */
export async function SimulationNotice() {
  const sentences = armedSentences(await simulatorSettingsForNotice());
  if (sentences.length === 0) return null;

  return (
    <aside
      role="status"
      data-testid="simulation-notice"
      className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm"
    >
      <span className="font-medium">A simulated failure is armed.</span>{" "}
      {sentences.join(" ")}{" "}
      <Link href="/simulation" className="underline underline-offset-4">
        Open Simulation
      </Link>
    </aside>
  );
}
