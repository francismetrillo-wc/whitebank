// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BookingItem } from "@/lib/bookings";
import type { ChecklistLine } from "@/lib/offers";
import {
  mariaApprovedItem,
  mariaPending,
  mayCheck,
  maySubmit,
  NO_BOOKING_ACTIONS,
  ownBooking,
} from "@/test-support/bookings";
import { mariaOffer, mariaSigned } from "@/test-support/offers";

const getApplication = vi.fn();
vi.mock("@/lib/lending", () => ({
  getApplication,
  // As the real one: what a page is given, or why it was given nothing.
  loadForPage: async (load: () => Promise<unknown>) => {
    try {
      return { state: "loaded", data: await load() };
    } catch {
      return { state: "not-found" };
    }
  },
}));

const { BookingsBoard, BookingsBoardView } = await import("./bookings-board");
type Panel = Parameters<typeof BookingsBoardView>[0]["panel"];

/**
 * The Bookings page of edition 2.0.
 *
 * Spec: openspec/specs/console-look, "The Bookings page of edition 2.0 is
 * laid out as the prototype's Booking screen".
 */
const MARIA = mariaApprovedItem.id;
const item = (id: string, status: string, more: Partial<BookingItem> = {}) => ({
  ...mariaApprovedItem,
  id,
  reference: `APP-00000${id}`,
  status,
  ...more,
});
const line = (id: string, label: string, met: boolean): ChecklistLine => ({
  id,
  label,
  met,
  detail: met ? "Done." : "Not yet.",
  at: null,
});
const fourMet = [
  line("approval", "Approval complete", true),
  line("accepted", "Offer accepted by the borrower", true),
  line("signed", "Loan agreement signed", true),
  line("account", "Receiving account on file", true),
];
const shown = (
  status: string,
  bookingActions = NO_BOOKING_ACTIONS,
  checklist: ChecklistLine[] | null = fourMet,
): Panel => ({
  state: "shown",
  application: {
    id: MARIA,
    reference: "APP-000001",
    status: status as never,
    applicant: { fullName: "Maria Santos" } as never,
    checklist,
    bookingActions,
    offer: status === "AUTO_APPROVED" ? mariaOffer : mariaSigned,
    offerNotPrepared: null,
  },
});
const ready = item(MARIA, "READY_FOR_BOOKING", { reference: "APP-000001" });
const counts = () =>
  Object.fromEntries(
    screen
      .getAllByTestId("count")
      .map((tile) => [
        tile.querySelector("p")?.textContent,
        tile.querySelector("b")?.textContent,
      ]),
  );
const groupTitles = () =>
  [
    ...document.querySelectorAll(
      '[data-testid^="bookings-"][data-slot="card"]',
    ),
  ].map((card) => card.querySelector('[data-slot="card-title"]')?.textContent);
const panel = () => within(screen.getByTestId("checklist-panel"));

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("BookingsBoardView", () => {
  /** Scenario: Marco Bautista's Bookings page. */
  it("counts and lists a signed application as ready to book, with its checklist and Submit for booking beside it", () => {
    render(
      <BookingsBoardView
        items={[ready]}
        viewName={undefined}
        subjectId={MARIA}
        panel={shown("READY_FOR_BOOKING", maySubmit)}
      />,
    );

    expect(counts()).toMatchObject({
      "Ready to book": "1",
      "Waiting for checker": "0",
    });
    const readyCard = within(screen.getByTestId("bookings-ready"));
    expect(readyCard.getByTestId("booking-row").textContent).toContain(
      "Maria Santos",
    );
    expect(
      readyCard.getByRole("link", { name: "APP-000001" }).getAttribute("href"),
    ).toBe(`/applications/${MARIA}`);

    expect(screen.getByTestId("panel-applicant").textContent).toBe(
      "Maria Santos",
    );
    const lines = panel().getAllByTestId("panel-line");
    expect(lines).toHaveLength(4);
    expect(lines.every((one) => one.getAttribute("data-met") === "yes")).toBe(
      true,
    );
    expect(lines[0].textContent).toContain("Met.");
    const act = panel().getByRole("link", { name: "Submit for booking" });
    // The act is confirmed on a page of its own, as everywhere else.
    expect(act.getAttribute("href")).toBe(
      `/applications/${MARIA}/booking/submit`,
    );
  });

  /** Scenario: The panel offers a user only what the API allows. */
  it("offers the maker of a booking no act, and says someone else has to check it", () => {
    const waiting = item(MARIA, "BOOKING_PENDING_CHECK", {
      booking: mariaPending,
    });
    render(
      <BookingsBoardView
        items={[waiting]}
        viewName={undefined}
        subjectId={MARIA}
        panel={shown("BOOKING_PENDING_CHECK", ownBooking)}
      />,
    );

    expect(
      within(screen.getByTestId("bookings-checking")).getAllByTestId(
        "booking-row",
      ),
    ).toHaveLength(1);
    expect(screen.queryByTestId("panel-acts")).toBeNull();
    expect(screen.getByTestId("panel-blocked").textContent).toBe(
      "You submitted this booking, so someone else has to check it.",
    );
  });

  it("offers a supervisor Check and book on the same booking", () => {
    const waiting = item(MARIA, "BOOKING_PENDING_CHECK", {
      booking: mariaPending,
    });
    render(
      <BookingsBoardView
        items={[waiting]}
        viewName={undefined}
        subjectId={MARIA}
        panel={shown("BOOKING_PENDING_CHECK", mayCheck)}
      />,
    );

    expect(
      panel()
        .getByRole("link", { name: "Check and book" })
        .getAttribute("href"),
    ).toBe(`/applications/${MARIA}/booking/check`);
    expect(screen.queryByTestId("panel-blocked")).toBeNull();
  });

  it("offers nothing the API did not allow, whatever the status", () => {
    render(
      <BookingsBoardView
        items={[ready]}
        viewName={undefined}
        subjectId={MARIA}
        panel={shown("READY_FOR_BOOKING", NO_BOOKING_ACTIONS)}
      />,
    );

    expect(screen.queryByTestId("panel-acts")).toBeNull();
    expect(panel().queryByRole("link", { name: /book/i })).toBeNull();
    expect(screen.getByTestId("panel-waiting").textContent).toContain(
      "waiting for a loan operations user to submit it for booking",
    );
  });

  it("shows a line that is not met as not met, in words", () => {
    render(
      <BookingsBoardView
        items={[mariaApprovedItem]}
        viewName={undefined}
        subjectId={MARIA}
        panel={shown("AUTO_APPROVED", NO_BOOKING_ACTIONS, [
          fourMet[0],
          line("accepted", "Offer accepted by the borrower", false),
        ])}
      />,
    );

    const lines = panel().getAllByTestId("panel-line");
    expect(lines.map((one) => one.getAttribute("data-met"))).toEqual([
      "yes",
      "no",
    ]);
    expect(lines[1].textContent).toContain("Not met.");
  });

  /** Scenario: Nothing to book. */
  it("says there is nothing to book, and that no application is ready, for an empty list", () => {
    render(
      <BookingsBoardView
        items={[]}
        viewName={undefined}
        subjectId={null}
        panel={{ state: "none" }}
      />,
    );

    expect(screen.getByTestId("no-bookings").textContent).toContain(
      "There is nothing to book yet.",
    );
    expect(screen.getByTestId("panel-empty").textContent).toContain(
      "No application is ready to book or waiting for its check.",
    );
    expect(screen.queryAllByTestId("booking-row")).toHaveLength(0);
    expect(Object.values(counts())).toEqual(["0", "0", "0", "0"]);
  });

  it("lists every row once, in groups, each row with its link by reference", () => {
    const items = [
      item("1", "BOOKED"),
      item("2", "AUTO_APPROVED"),
      item("3", "READY_FOR_BOOKING"),
      item("4", "BOOKING_FAILED"),
      item("5", "BOOKING_PENDING_CHECK"),
    ];
    render(
      <BookingsBoardView
        items={items}
        viewName={undefined}
        subjectId="3"
        panel={{ state: "none" }}
      />,
    );

    expect(groupTitles()).toEqual([
      "Ready to book",
      "Waiting for checker",
      "Booking exceptions",
      "Awaiting the borrower's signature",
      "Booked",
    ]);
    const rows = screen.getAllByTestId("booking-row");
    expect(rows).toHaveLength(5);
    for (const one of items) {
      expect(
        screen.getByRole("link", { name: one.reference }).getAttribute("href"),
      ).toBe(`/applications/${one.id}`);
    }
    // The row the panel is about is the one marked.
    expect(rows.filter((row) => row.className === "wb-chosen")).toHaveLength(1);
  });

  it("names the page and filters the rows in a view, and keeps the view when a checklist is chosen", () => {
    render(
      <BookingsBoardView
        items={[item("1", "BOOKED"), item("2", "AUTO_APPROVED")]}
        viewName="signing"
        subjectId={null}
        panel={{ state: "none" }}
      />,
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Documents and signing",
    );
    expect(screen.getAllByTestId("booking-row")).toHaveLength(1);
    expect(
      screen.getByRole("link", { name: "Checklist" }).getAttribute("href"),
    ).toBe("/bookings?view=signing&open=2");
    // The counts are of the whole list, not of the view, and say so.
    expect(counts().Booked).toBe("1");
    expect(screen.getByTestId("counts").textContent).toContain(
      "of all 2 in the list, not only this view",
    );
    // Every row's Checklist link is named alike; its reference describes it.
    const checklist = screen.getByRole("link", { name: "Checklist" });
    expect(checklist.getAttribute("aria-describedby")).toMatch(/^\S+$/);
    expect(
      document.getElementById(
        checklist.getAttribute("aria-describedby") as string,
      )?.textContent,
    ).toBe("APP-000002");
  });

  it("says a view is empty in the view's own words", () => {
    render(
      <BookingsBoardView
        items={[item("1", "BOOKED")]}
        viewName="exceptions"
        subjectId={null}
        panel={{ state: "none" }}
      />,
    );

    expect(screen.getByTestId("view-empty").textContent).toBe(
      "No booking has failed.",
    );
    expect(screen.queryAllByTestId("booking-row")).toHaveLength(0);
  });

  it("is headed Bookings, and shows the whole list, for a view it does not know", () => {
    render(
      <BookingsBoardView
        items={[item("1", "BOOKED"), item("2", "AUTO_APPROVED")]}
        viewName="everything"
        subjectId={null}
        panel={{ state: "none" }}
      />,
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Bookings",
    );
    expect(screen.getAllByTestId("booking-row")).toHaveLength(2);
    // No link keeps a view the page does not have.
    expect(
      screen
        .getAllByRole("link", { name: "Checklist" })
        .map((link) => link.getAttribute("href"))
        .sort(),
    ).toEqual(["/bookings?open=1", "/bookings?open=2"]);
  });
});

describe("BookingsBoard", () => {
  it("reads the application that is ready to book, as the signed-in user, and shows what came back", async () => {
    getApplication.mockResolvedValue(
      (shown("READY_FOR_BOOKING", maySubmit) as { application: unknown })
        .application,
    );

    render(
      await BookingsBoard({
        items: [item("9", "BOOKED"), ready],
        viewName: undefined,
        chosenId: undefined,
      }),
    );

    expect(getApplication).toHaveBeenCalledTimes(1);
    expect(getApplication).toHaveBeenCalledWith(MARIA);
    expect(
      panel().getByRole("link", { name: "Submit for booking" }),
    ).toBeTruthy();
  });

  it("reads the application chosen in the address", async () => {
    getApplication.mockResolvedValue(
      (shown("BOOKED") as { application: unknown }).application,
    );

    render(
      await BookingsBoard({
        items: [item("9", "BOOKED"), ready],
        viewName: undefined,
        chosenId: "9",
      }),
    );

    expect(getApplication).toHaveBeenCalledWith("9");
  });

  it("asks the API for nothing when no application is ready, waiting or chosen", async () => {
    render(
      await BookingsBoard({
        items: [item("9", "BOOKED")],
        viewName: undefined,
        chosenId: undefined,
      }),
    );

    expect(getApplication).not.toHaveBeenCalled();
    expect(screen.getByTestId("panel-empty")).toBeTruthy();
  });

  it("does not read an application the view leaves out, even when the address names it", async () => {
    render(
      await BookingsBoard({
        items: [item("9", "BOOKED")],
        viewName: "exceptions",
        chosenId: "9",
      }),
    );

    expect(getApplication).not.toHaveBeenCalled();
  });

  it("says so when the API does not return the application, and offers no act", async () => {
    getApplication.mockRejectedValue(new Error("refused"));

    render(
      await BookingsBoard({
        items: [ready],
        viewName: undefined,
        chosenId: undefined,
      }),
    );

    expect(screen.getByTestId("panel-empty").textContent).toBe(
      "The lending service did not return this application.",
    );
    expect(screen.queryByTestId("panel-acts")).toBeNull();
  });
});
