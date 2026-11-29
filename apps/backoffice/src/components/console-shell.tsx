import { LogOut } from "lucide-react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { signOutAction } from "@/app/sign-in/actions";
import { ConsoleNav } from "@/components/console-nav";
import { EditionMark } from "@/components/edition-mark";
import { LiveUpdatesForStaff } from "@/components/live-updates-for-staff";
import { ShellFrame } from "@/components/shell-frame";
import { Crumbs, SideNav } from "@/components/side-nav";
import {
  SignedInUser,
  SignedInUserPlaceholder,
} from "@/components/signed-in-user";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/console-look";
import { isEditionTwo } from "@/lib/edition";
import { listApplicationsOnce, listBookingsOnce } from "@/lib/lending";
import {
  APPLICATION_VIEWS,
  BOOKING_VIEWS,
  countInView,
} from "@/lib/list-views";
import { type NavigationGroup, navigationGroups } from "@/lib/navigation";
import { getCurrentUser } from "@/lib/session";
import { roleLabel } from "@/lib/staff";
import { systemStatusOnce } from "@/lib/system-status";

/**
 * The frame around every page a signed-in staff member sees, chosen by the
 * edition the API states in its health answer: the prototype's sidebar and
 * top bar in edition 2.0, and in edition 1.0 the header it always had
 * (ADR-005 R2, R4). An API that does not answer, or states no edition,
 * gets the frame of edition 1.0: the console never claims an edition it
 * was not told.
 */
export async function ConsoleShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return isEditionTwo(await systemStatusOnce()) ? (
    <PrototypeShell>{children}</PrototypeShell>
  ) : (
    <ClassicShell>{children}</ClassicShell>
  );
}

/**
 * Edition 1.0's frame, as it was before edition 2.0 had one of its own.
 * Nothing here is to change (ADR-005 R4).
 */
export function ClassicShell({ children }: { children: React.ReactNode }) {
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
        {children}
      </div>
    </div>
  );
}

/**
 * How many rows each view in the sidebar has. The lists are the role's
 * own, asked for once for a request and shared with the page that shows
 * them. If a list cannot be read, for whatever reason, its links show no
 * number and the frame is drawn all the same: a count is a convenience,
 * and the page itself says what the API said.
 */
async function sidebarCounts(
  groups: NavigationGroup[],
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const link of groups.flatMap((group) => group.links)) {
    if (!link.count) continue;
    try {
      counts[link.href] =
        link.count.list === "bookings"
          ? countInView(
              await listBookingsOnce(),
              BOOKING_VIEWS,
              link.count.view,
            )
          : countInView(
              await listApplicationsOnce(),
              APPLICATION_VIEWS,
              link.count.view,
            );
    } catch (error) {
      // A redirect to sign-in, and the framework's other signals, go on.
      unstable_rethrow(error);
      // Anything else leaves this link without a number, and no more.
    }
  }
  return counts;
}

/**
 * Edition 2.0's frame, after the project's prototype: a sidebar with the
 * role's links in groups, and a top bar with where the page is, that the
 * services are simulated, the edition, who is signed in and the way out.
 *
 * The links come from the role, as a convenience: every page still asks
 * the API, which decides (ADR-002 R4). There is one "Sign out" and one
 * element with the user's name, in the top bar, at every screen size; the
 * sidebar repeats the name for the eye only.
 */
export async function PrototypeShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const groups = navigationGroups(user.role);
  const counts = await sidebarCounts(groups);
  const role = roleLabel(user.role);
  const letters = initials(user.fullName);

  return (
    <ShellFrame
      sidebar={
        <>
          <Link href="/" className="wb-brand">
            <span aria-hidden="true" className="wb-mark">
              W
            </span>
            <span>
              <b>WhiteBank Lending</b>
              <small>Staff console</small>
            </span>
          </Link>
          <SideNav groups={groups} counts={counts} />
          <div aria-hidden="true" className="wb-sideuser">
            <span className="wb-avd">{letters}</span>
            <div>
              <b>{user.fullName}</b>
              <small>{role}</small>
            </div>
          </div>
          <p className="wb-sidefoot">
            Synthetic data only. Every outside service is simulated.
          </p>
        </>
      }
      crumbs={<Crumbs groups={groups} />}
      right={
        <>
          <span className="wb-env" title="No real provider is ever called">
            Simulated services
          </span>
          <EditionMark />
          <div className="wb-user">
            <span aria-hidden="true" className="wb-avd">
              {letters}
            </span>
            <span>
              <b data-testid="current-user-name">{user.fullName}</b>
              <small data-testid="current-user-role">{role}</small>
            </span>
          </div>
          <form action={signOutAction}>
            <button type="submit" className="wb-out">
              <LogOut aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </form>
        </>
      }
    >
      <LiveUpdatesForStaff />
      {children}
    </ShellFrame>
  );
}
