import { LiveUpdates } from "@/components/live-updates";
import { systemStatusOnce } from "@/lib/system-status";
import { isEditionTwo } from "@/lib/edition";
import { getCurrentUser } from "@/lib/session";

/**
 * Server component: switches the live updates on for a signed-in member of
 * staff in an edition 2.0 system, and renders nothing in edition 1.0, whose
 * console opens no stream and is as it always was (ADR-005 R4).
 *
 * The edition is read from the API's health answer, which the header's
 * edition mark reads too: `systemStatusOnce` asks the API once for a
 * request, however many parts of the page want to know.
 */
export async function LiveUpdatesForStaff() {
  // No stream without a session the API has just accepted.
  await getCurrentUser();
  if (!isEditionTwo(await systemStatusOnce())) return null;
  return <LiveUpdates />;
}
