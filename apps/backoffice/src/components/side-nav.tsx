"use client";

import {
  Banknote,
  TriangleExclamationPoint,
  FilePlus,
  FileText,
  Inbox,
  MessageSquareText,
  PenLine,
  SlidersHorizontal,
  SquareCheck,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  crumbsFor,
  currentLink,
  type NavigationGroup,
  type SidebarLink,
} from "@/lib/navigation";

const ICONS: Record<SidebarLink["icon"], typeof Inbox> = {
  queue: Inbox,
  applications: FileText,
  new: FilePlus,
  approvals: SquareCheck,
  signing: PenLine,
  bookings: MessageSquareText,
  released: Banknote,
  exceptions: TriangleExclamationPoint,
  simulation: SlidersHorizontal,
};

/** The view an address names, if any. */
function useAddress(): { pathname: string; view: string | null } {
  return { pathname: usePathname(), view: useSearchParams().get("view") };
}

/**
 * The navigation of edition 2.0's sidebar: a role's links in named groups,
 * the one for the page being shown marked as current, and beside a view
 * the number of rows it has. Which links there are is worked out on the
 * server from the role; this part only knows which page is on the screen.
 *
 * A count is not part of a link's name, so a link is still found by the
 * words on it. It is the link's description, for whoever cannot see it.
 */
export function SideNav({
  groups,
  counts,
}: {
  groups: NavigationGroup[];
  /** Rows in a view, by the view's address. */
  counts: Record<string, number>;
}) {
  const { pathname, view } = useAddress();
  const current = currentLink(groups, pathname, view);

  return (
    <nav aria-label="Main" className="wb-nav">
      {groups.map((group) => (
        <div key={group.title} className="wb-ng">
          <p>{group.title}</p>
          {group.links.map((link) => {
            const Icon = ICONS[link.icon];
            const count = counts[link.href] ?? 0;
            // An id has no spaces: aria-describedby is a list of ids
            // separated by spaces, and one with a space in it names nothing.
            const counted = `count-${link.href.replace(/[^a-z0-9]+/gi, "-")}`;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={current === link.href ? "page" : undefined}
                aria-describedby={count > 0 ? counted : undefined}
              >
                <Icon aria-hidden="true" />
                <span className="wb-nl">{link.label}</span>
                {count > 0 && (
                  <>
                    <span
                      aria-hidden="true"
                      data-testid="nav-count"
                      className="wb-cnt"
                    >
                      {count}
                    </span>
                    {/* Not part of the link's name, so the link is still
                        found by its words; read out as its description. */}
                    <span id={counted} hidden>
                      {count === 1 ? "1 row" : `${count} rows`} in this view
                    </span>
                  </>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** Where the page is, in the top bar: its group, then its own name. */
export function Crumbs({ groups }: { groups: NavigationGroup[] }) {
  const { pathname, view } = useAddress();
  const crumbs = crumbsFor(groups, pathname, view);
  if (crumbs.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" data-testid="crumbs" className="wb-bc">
      {crumbs.map((crumb, index) =>
        index === crumbs.length - 1 ? (
          <b key={index}>{crumb}</b>
        ) : (
          <span key={index} className="contents">
            <span>{crumb}</span>
            <span aria-hidden="true" className="wb-sep">
              /
            </span>
          </span>
        ),
      )}
    </nav>
  );
}
