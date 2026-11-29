import { LiveUpdates } from "@/components/live-updates";
import { getSystemStatus } from "@/lib/api";
import { isEditionTwo } from "@/lib/edition";
import { getCurrentUser } from "@/lib/session";

/**
 * Server component: switches the live updates on for a signed-in member of
 * staff in an edition 2.0 system, and renders nothing in edition 1.0, whose
 * console opens no stream and is as it always was (ADR-005 R4).
 */
export async function LiveUpdatesForStaff() {
  // No stream without a session the API has just accepted.
  await getCurrentUser();
  if (!isEditionTwo(await getSystemStatus())) return null;
  return <LiveUpdates />;
}
