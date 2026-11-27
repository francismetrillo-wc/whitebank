import { getCurrentUser } from "@/lib/session";

/**
 * Hands back its children only once the API has accepted the session.
 * Without a valid session the visitor is sent to the sign-in page instead
 * (see getCurrentUser), and the children are never rendered.
 *
 * The console layout wraps every page in this, so a page author cannot
 * forget the check.
 */
export async function SignedInOnly({
  children,
}: {
  children: React.ReactNode;
}) {
  await getCurrentUser();
  return children;
}
