import { describe, expect, it } from "vitest";
import { APPLICATION_STATUSES } from "./applications";
import {
  APPLICATION_VIEWS,
  applicationCounts,
  approvalCounts,
  BOOKING_VIEWS,
  bookingCounts,
  bookingGroups,
  checklistSubject,
  countInView,
  rowsInView,
  viewOf,
} from "./list-views";

/** Spec: openspec/specs/console-look. */
const row = (status: string, id = status.toLowerCase()) => ({ id, status });
const everyStatus = APPLICATION_STATUSES.map((status) => row(status));
const statusesIn = (rows: { status: string }[]) =>
  rows.map((one) => one.status).sort();

describe("views of a list", () => {
  /** "The rows of each view": the table in the requirement. */
  it.each([
    [
      "Bookings",
      BOOKING_VIEWS,
      "queue",
      ["BOOKING_FAILED", "BOOKING_PENDING_CHECK", "READY_FOR_BOOKING"],
    ],
    ["Bookings", BOOKING_VIEWS, "signing", ["APPROVED", "AUTO_APPROVED"]],
    ["Bookings", BOOKING_VIEWS, "released", ["BOOKED"]],
    ["Bookings", BOOKING_VIEWS, "exceptions", ["BOOKING_FAILED"]],
    ["Applications", APPLICATION_VIEWS, "queue", ["REFERRED", "SUBMITTED"]],
  ])(
    "%s, view %s (%s): the rows of its statuses and no other",
    (_list, views, name, statuses) => {
      const view = viewOf(views, name as string);
      expect(view).not.toBeNull();
      expect(statusesIn(rowsInView(everyStatus, view))).toEqual(statuses);
    },
  );

  it("has the views the sidebar links to, and no other", () => {
    expect(Object.keys(BOOKING_VIEWS).sort()).toEqual([
      "exceptions",
      "queue",
      "released",
      "signing",
    ]);
    expect(Object.keys(APPLICATION_VIEWS)).toEqual(["queue"]);
  });

  /** "A view filters the role's own list". */
  it("shows an application awaiting signature under Documents and signing, and nothing under Booking exceptions", () => {
    const list = [row("AUTO_APPROVED", "maria")];
    expect(rowsInView(list, viewOf(BOOKING_VIEWS, "signing"))).toEqual(list);
    expect(rowsInView(list, viewOf(BOOKING_VIEWS, "exceptions"))).toEqual([]);
    expect(BOOKING_VIEWS.exceptions.empty).toBe("No booking has failed.");
  });

  /** "A view the page does not know". */
  it.each(["everything", "", "toString", "constructor", "__proto__"])(
    "shows the whole list for the view %j",
    (name) => {
      expect(viewOf(BOOKING_VIEWS, name)).toBeNull();
      expect(rowsInView(everyStatus, viewOf(BOOKING_VIEWS, name))).toEqual(
        everyStatus,
      );
    },
  );

  it("shows the whole list when the address names no view", () => {
    expect(viewOf(APPLICATION_VIEWS, undefined)).toBeNull();
    expect(rowsInView(everyStatus, null)).toEqual(everyStatus);
  });

  it("never drops a row whose status it does not know from the whole list", () => {
    const list = [row("ON_HOLD")];
    expect(rowsInView(list, null)).toEqual(list);
    expect(rowsInView(list, viewOf(BOOKING_VIEWS, "queue"))).toEqual([]);
  });

  it("counts the rows of a view beside its link", () => {
    expect(countInView(everyStatus, BOOKING_VIEWS, "queue")).toBe(3);
    expect(countInView(everyStatus, BOOKING_VIEWS, "signing")).toBe(2);
    expect(countInView(everyStatus, APPLICATION_VIEWS, "queue")).toBe(2);
    expect(countInView([], BOOKING_VIEWS, "queue")).toBe(0);
  });
});

describe("the counts above a list", () => {
  const figures = (counts: { label: string; count: number }[]) =>
    Object.fromEntries(counts.map((one) => [one.label, one.count]));

  /** "The counts above the Applications list". */
  it("counts an applications list of six", () => {
    const list = [
      row("REFERRED", "1"),
      row("REFERRED", "2"),
      row("RECOMMENDED", "3"),
      row("AUTO_APPROVED", "4"),
      row("BOOKED", "5"),
      row("DRAFT", "6"),
    ];
    const counts = applicationCounts(list);
    expect(figures(counts)).toEqual({
      "In the work queue": 2,
      "Awaiting approval": 1,
      "Approved, not yet booked": 1,
      Booked: 1,
    });
    // The counts say what they are counts of.
    expect(counts.map((one) => one.note)).toContain("of the 6 listed below");
  });

  /** Spec: statement-request, "The console shows the request, the wait and the analysis". */
  it("leaves an application that waits for statements out of the work queue and counts it under no heading, as a draft and a declined one are", () => {
    const waiting = [row("STATEMENTS_REQUESTED")];
    expect(rowsInView(waiting, viewOf(APPLICATION_VIEWS, "queue"))).toEqual([]);
    expect(figures(applicationCounts(waiting))).toEqual({
      "In the work queue": 0,
      "Awaiting approval": 0,
      "Approved, not yet booked": 0,
      Booked: 0,
    });
    for (const status of ["DRAFT", "DECLINED"]) {
      const total = applicationCounts([row(status)]).reduce(
        (sum, one) => sum + one.count,
        0,
      );
      expect(total).toBe(0);
    }
    // It is still on the whole list.
    expect(rowsInView(waiting, null)).toEqual(waiting);
  });

  it("counts an escalated application as awaiting approval, and every status on the way to a booked loan as approved", () => {
    expect(figures(applicationCounts(everyStatus))).toEqual({
      "In the work queue": 2,
      "Awaiting approval": 2,
      "Approved, not yet booked": 5,
      Booked: 1,
    });
  });

  /** "The counts above the Approvals list". */
  it("counts an approvals list of three", () => {
    const item = (id: string, status: string, withinAuthority: boolean) => ({
      id,
      status,
      withinAuthority,
      ownRecommendation: false,
    });
    const counts = approvalCounts([
      item("1", "RECOMMENDED", true),
      item("2", "RECOMMENDED", true),
      item("3", "ESCALATED", false),
    ]);
    expect(figures(counts)).toEqual({
      "Awaiting a decision": 3,
      "Within your authority": 2,
      Escalated: 1,
    });
    // The counts say what they are counts of.
    expect(counts[0].note).toBe("every row listed below");
  });

  it("says, in a view, that the counts are of the whole list and not of the rows drawn", () => {
    const list = [
      { id: "1", status: "BOOKED" },
      { id: "2", status: "AUTO_APPROVED" },
    ];
    const note = "of all 2 in the list, not only this view";
    expect(bookingCounts(list, true).map((one) => one.note)).toContain(note);
    expect(applicationCounts(list, true).map((one) => one.note)).toContain(
      note,
    );
    // And outside a view, that they are of the rows below.
    expect(bookingCounts(list).map((one) => one.note)).toContain(
      "of the 2 listed below",
    );
  });

  it("counts the bookings list by where each booking stands", () => {
    expect(figures(bookingCounts(everyStatus))).toEqual({
      "Ready to book": 1,
      "Waiting for checker": 1,
      "Booking exceptions": 1,
      Booked: 1,
    });
  });

  /** "A count is never of money". */
  it("gives whole numbers of rows, whatever the rows hold", () => {
    // Rows that carry amounts: nothing here may add them up.
    const list = [
      { ...row("BOOKED", "1"), amountCentavos: 15_000_000 },
      { ...row("BOOKED", "2"), amountCentavos: 12_000_000 },
      { ...row("READY_FOR_BOOKING", "3"), amountCentavos: 5_000_000 },
    ];
    for (const counts of [bookingCounts(list), applicationCounts(list)]) {
      for (const one of counts) {
        expect(Number.isInteger(one.count)).toBe(true);
        expect(one.count).toBeLessThanOrEqual(list.length);
      }
    }
    expect(figures(bookingCounts(list)).Booked).toBe(2);
  });

  it("counts nothing in an empty list", () => {
    for (const one of [
      ...bookingCounts([]),
      ...applicationCounts([]),
      ...approvalCounts([]),
    ]) {
      expect(one.count).toBe(0);
    }
  });
});

describe("the groups of the Bookings page", () => {
  const titles = (groups: { title: string }[]) =>
    groups.map((group) => group.title);

  it("lists every row in its group, in the order of the page", () => {
    const groups = bookingGroups(everyStatus, null);
    expect(titles(groups)).toEqual([
      "Ready to book",
      "Waiting for checker",
      "Booking exceptions",
      "Awaiting the borrower's signature",
      "Booked",
      // What loan operations are not given is still shown if it arrives.
      "Other",
    ]);
    expect(statusesIn(groups[3].rows)).toEqual(["APPROVED", "AUTO_APPROVED"]);
    const listed = groups.flatMap((group) => group.rows);
    expect(listed).toHaveLength(everyStatus.length);
  });

  it("draws the first two groups even when empty, and the others only with rows", () => {
    const groups = bookingGroups([row("BOOKED")], null);
    expect(titles(groups)).toEqual([
      "Ready to book",
      "Waiting for checker",
      "Booked",
    ]);
    expect(groups[0]).toMatchObject({
      rows: [],
      empty: "Nothing is ready to book.",
    });
  });

  it("draws both first groups, empty, for an empty list", () => {
    expect(titles(bookingGroups([], null))).toEqual([
      "Ready to book",
      "Waiting for checker",
    ]);
  });

  it("draws, in a view, only the groups that view can hold", () => {
    const signing = viewOf(BOOKING_VIEWS, "signing");
    expect(titles(bookingGroups(everyStatus, signing))).toEqual([
      "Awaiting the borrower's signature",
    ]);
    // Nothing is awaiting signature: the view has no group at all.
    expect(bookingGroups([row("BOOKED")], signing)).toEqual([]);

    const queue = viewOf(BOOKING_VIEWS, "queue");
    expect(titles(bookingGroups([row("BOOKED")], queue))).toEqual([
      "Ready to book",
      "Waiting for checker",
    ]);
  });
});

describe("the application the checklist panel shows", () => {
  const list = [
    row("BOOKED", "booked"),
    row("BOOKING_PENDING_CHECK", "waiting"),
    row("READY_FOR_BOOKING", "ready"),
    row("READY_FOR_BOOKING", "ready-2"),
  ];

  it("is the one chosen in the address", () => {
    expect(checklistSubject(list, "booked")?.id).toBe("booked");
  });

  it("is otherwise the first ready to book", () => {
    expect(checklistSubject(list, undefined)?.id).toBe("ready");
  });

  it("is otherwise the first waiting for its check", () => {
    expect(checklistSubject(list.slice(0, 2), undefined)?.id).toBe("waiting");
  });

  it("is the first ready to book when the one chosen is not among the rows shown", () => {
    expect(checklistSubject(list, "someone-elses")?.id).toBe("ready");
  });

  it("is none when nothing is ready or waiting and none is chosen", () => {
    expect(checklistSubject([row("BOOKED")], undefined)).toBeNull();
    expect(checklistSubject([], "anything")).toBeNull();
  });
});
