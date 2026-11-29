/**
 * Views, groups and counts of a list, for the console of edition 2.0.
 *
 * Everything here reads the rows the API returned and sorts them by their
 * status, for display. It decides nothing: which rows a user is given is
 * the API's (ADR-002 R4), a view asks the API for nothing more, and a
 * count is a count of rows, never a sum of money (ADR-001 R5). A row whose
 * status is not known here is never dropped from the whole list.
 */

interface Row {
  id: string;
  status: string;
}

export interface ListView {
  /** The page's heading in this view. */
  title: string;
  description: string;
  statuses: readonly string[];
  /** Said when the view has no rows. */
  empty: string;
}

/** Views of the bookings list, by the name in the address. */
export const BOOKING_VIEWS: Record<string, ListView> = {
  queue: {
    title: "Work queue",
    description:
      "Applications waiting on loan operations: ready to book, waiting for their check, or failed and waiting for a retry.",
    statuses: ["READY_FOR_BOOKING", "BOOKING_PENDING_CHECK", "BOOKING_FAILED"],
    empty: "Nothing is waiting on loan operations.",
  },
  signing: {
    title: "Documents and signing",
    description:
      "Approved applications whose offer the borrower has not yet accepted and signed.",
    statuses: ["AUTO_APPROVED", "APPROVED"],
    empty: "No approved application is waiting for its borrower's signature.",
  },
  released: {
    title: "Disbursements",
    description:
      "Booked loans. Each was released once, to the account named on its page.",
    statuses: ["BOOKED"],
    empty: "No loan has been booked and released yet.",
  },
  exceptions: {
    title: "Booking exceptions",
    description:
      "Bookings that failed. Each can be retried from its page, with the same key.",
    statuses: ["BOOKING_FAILED"],
    empty: "No booking has failed.",
  },
};

/** Views of the applications list. */
export const APPLICATION_VIEWS: Record<string, ListView> = {
  queue: {
    title: "Work queue",
    description:
      "Applications waiting on a loan officer: referred for review, or submitted with a decision still to run.",
    statuses: ["REFERRED", "SUBMITTED"],
    empty: "Nothing is waiting on a loan officer.",
  },
};

/** The view an address names, or null for the whole list. */
export function viewOf(
  views: Record<string, ListView>,
  name: string | undefined,
): ListView | null {
  return name !== undefined && Object.hasOwn(views, name) ? views[name] : null;
}

/** The rows of a view; every row when there is no view. */
export function rowsInView<T extends Row>(
  rows: T[],
  view: ListView | null,
): T[] {
  return view ? rows.filter((row) => view.statuses.includes(row.status)) : rows;
}

/** How many rows a named view of a list has. */
export function countInView(
  rows: Row[],
  views: Record<string, ListView>,
  name: string,
): number {
  const view = viewOf(views, name);
  return view ? rowsInView(rows, view).length : rows.length;
}

export interface Count {
  label: string;
  count: number;
  /** A word or two under the figure. */
  note?: string;
}

const counted = (rows: Row[], statuses: readonly string[]): number =>
  rows.filter((row) => statuses.includes(row.status)).length;

/**
 * What a count is a count of: the rows the page was given. In a view the
 * page draws only some of those rows, and the counts are still of all.
 */
const ofListed = (rows: Row[], inView: boolean): string =>
  inView
    ? `of all ${rows.length} in the list, not only this view`
    : `of the ${rows.length} listed below`;

/** The figures above the bookings list. */
export function bookingCounts(rows: Row[], inView = false): Count[] {
  return [
    { label: "Ready to book", count: counted(rows, ["READY_FOR_BOOKING"]) },
    {
      label: "Waiting for checker",
      count: counted(rows, ["BOOKING_PENDING_CHECK"]),
    },
    {
      label: "Booking exceptions",
      count: counted(rows, ["BOOKING_FAILED"]),
      note: "failed, can be retried",
    },
    {
      label: "Booked",
      count: counted(rows, ["BOOKED"]),
      note: ofListed(rows, inView),
    },
  ];
}

/** The figures above the applications list. */
export function applicationCounts(rows: Row[], inView = false): Count[] {
  return [
    {
      label: "In the work queue",
      count: counted(rows, APPLICATION_VIEWS.queue.statuses),
      note: "waiting on a loan officer",
    },
    {
      label: "Awaiting approval",
      count: counted(rows, ["RECOMMENDED", "ESCALATED"]),
    },
    {
      label: "Approved, not yet booked",
      count: counted(rows, [
        "AUTO_APPROVED",
        "APPROVED",
        "READY_FOR_BOOKING",
        "BOOKING_PENDING_CHECK",
        "BOOKING_FAILED",
      ]),
    },
    {
      label: "Booked",
      count: counted(rows, ["BOOKED"]),
      note: ofListed(rows, inView),
    },
  ];
}

/** The figures above the approvals list. */
export function approvalCounts(
  rows: (Row & { withinAuthority: boolean; ownRecommendation: boolean })[],
): Count[] {
  return [
    {
      label: "Awaiting a decision",
      count: rows.length,
      note: "every row listed below",
    },
    {
      label: "Within your authority",
      // The API says, row by row, whether the amount is within this
      // approver's authority. Nothing is compared here.
      count: rows.filter((row) => row.withinAuthority).length,
    },
    {
      label: "Escalated",
      count: counted(rows, ["ESCALATED"]),
      note: "passed up by another approver",
    },
  ];
}

export interface BookingGroup<T> {
  id: string;
  title: string;
  rows: T[];
  /** Said in place of rows when a group that is always drawn has none. */
  empty: string;
}

const GROUPS = [
  {
    id: "ready",
    title: "Ready to book",
    statuses: ["READY_FOR_BOOKING"],
    always: true,
    empty: "Nothing is ready to book.",
  },
  {
    id: "checking",
    title: "Waiting for checker",
    statuses: ["BOOKING_PENDING_CHECK"],
    always: true,
    empty: "No booking is waiting for its check.",
  },
  {
    id: "exceptions",
    title: "Booking exceptions",
    statuses: ["BOOKING_FAILED"],
    always: false,
    empty: "",
  },
  {
    id: "signing",
    title: "Awaiting the borrower's signature",
    statuses: ["AUTO_APPROVED", "APPROVED"],
    always: false,
    empty: "",
  },
  {
    id: "booked",
    title: "Booked",
    statuses: ["BOOKED"],
    always: false,
    empty: "",
  },
] as const;

/**
 * The bookings list in the groups the page draws, in order. The first two
 * are drawn even when empty, unless a view leaves them out; the others
 * only when they have rows. A row whose status belongs to no group is
 * listed last, under "Other", so that none is hidden.
 */
export function bookingGroups<T extends Row>(
  rows: T[],
  view: ListView | null,
): BookingGroup<T>[] {
  const shown = rowsInView(rows, view);
  const groups: BookingGroup<T>[] = [];
  for (const group of GROUPS) {
    const inGroup = shown.filter((row) =>
      (group.statuses as readonly string[]).includes(row.status),
    );
    const partOfView =
      !view || group.statuses.some((status) => view.statuses.includes(status));
    if (inGroup.length > 0 || (group.always && partOfView)) {
      groups.push({
        id: group.id,
        title: group.title,
        rows: inGroup,
        empty: group.empty,
      });
    }
  }
  const known: readonly string[] = GROUPS.flatMap((group) => group.statuses);
  const other = shown.filter((row) => !known.includes(row.status));
  if (other.length > 0) {
    groups.push({ id: "other", title: "Other", rows: other, empty: "" });
  }
  return groups;
}

/**
 * Which application the checklist panel is about: the one chosen in the
 * address when it is among the rows shown, or else the first ready to
 * book, or else the first waiting for its check. Null when there is none.
 */
export function checklistSubject<T extends Row>(
  rows: T[],
  chosenId: string | undefined,
): T | null {
  return (
    rows.find((row) => row.id === chosenId) ??
    rows.find((row) => row.status === "READY_FOR_BOOKING") ??
    rows.find((row) => row.status === "BOOKING_PENDING_CHECK") ??
    null
  );
}
