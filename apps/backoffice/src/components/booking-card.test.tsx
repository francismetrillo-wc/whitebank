// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  coreDidNotAgree,
  joelLoan,
  mariaBookedOnRetry,
  mariaChecked,
  mariaDisbursement,
  mariaFailed,
  mariaLoan,
  mariaPending,
  mayCheck,
  mayRetry,
  maySubmit,
  NO_BOOKING_ACTIONS,
  ownBooking,
} from "@/test-support/bookings";
import { BookingCard } from "./booking-card";

/**
 * The booking as the application page draws it.
 *
 * Spec: openspec/specs/booking/spec.md, "Console
 * bookings" and "Console booked loan and failed booking".
 */

const APP = "a7a3e776-f516-411b-afbb-c3db348cadc2";
type Shown = Parameters<typeof BookingCard>[0]["application"];
const application = (overrides: Partial<Shown>): Shown => ({
  id: APP,
  status: "AUTO_APPROVED",
  booking: null,
  loanAccount: null,
  disbursement: null,
  bookingActions: NO_BOOKING_ACTIONS,
  ...overrides,
});
const text = (testId: string) => screen.getByTestId(testId).textContent;
const links = () =>
  screen
    .queryAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);

afterEach(cleanup);

describe("BookingCard", () => {
  it("draws nothing for an application that has no booking and nothing to say about one", () => {
    const { container } = render(
      <BookingCard application={application({ status: "REFERRED" })} />,
    );

    expect(container.innerHTML).toBe("");
  });

  /** Scenario: Booking in the console (Marco Bautista, before he submits). */
  it("offers a loan operations user Submit for booking on an approved application", () => {
    render(
      <BookingCard application={application({ bookingActions: maySubmit })} />,
    );

    expect(links()).toEqual([
      ["Submit for booking", `/applications/${APP}/booking/submit`],
    ]);
    expect(screen.queryByTestId("booking-waiting")).toBeNull();
    expect(screen.queryByTestId("loan-account")).toBeNull();
  });

  /** Scenario: A loan operations user is told what a booking is waiting for. */
  it("tells a supervisor that an approved application is waiting to be submitted, and offers nothing", () => {
    render(<BookingCard application={application({})} />);

    expect(text("booking-waiting")).toBe(
      "This application is approved. It is waiting for a loan operations user to submit it for booking.",
    );
    expect(links()).toEqual([]);
  });

  it("tells the loan operations user that a pending booking is waiting for a supervisor, and offers nothing", () => {
    render(
      <BookingCard
        application={application({
          status: "BOOKING_PENDING_CHECK",
          booking: mariaPending,
        })}
      />,
    );

    expect(text("booking-waiting")).toBe(
      "This booking is waiting for a loan operations supervisor to check it.",
    );
    expect(links()).toEqual([]);
    expect(text("booking")).toContain(
      "₱150,000.00 over 24 months at 1.20% a month",
    );
    expect(text("booking")).toContain("Submitted by Marco Bautista");
    expect(text("booking")).toContain("Not yet checked.");
    expect(text("booking-key")).toBe(mariaPending.idempotencyKey);
  });

  it("offers a supervisor Check and book on a pending booking", () => {
    render(
      <BookingCard
        application={application({
          status: "BOOKING_PENDING_CHECK",
          booking: mariaPending,
          bookingActions: mayCheck,
        })}
      />,
    );

    expect(links()).toEqual([
      ["Check and book", `/applications/${APP}/booking/check`],
    ]);
    expect(screen.queryByTestId("booking-waiting")).toBeNull();
  });

  /** Scenario: The maker is told why checking is not offered. */
  it("tells the maker of a booking that someone else has to check it, and offers no Check", () => {
    render(
      <BookingCard
        application={application({
          status: "BOOKING_PENDING_CHECK",
          booking: mariaPending,
          bookingActions: ownBooking,
        })}
      />,
    );

    expect(text("booking-blocked")).toBe(
      "You submitted this booking, so someone else has to check it.",
    );
    expect(links()).toEqual([]);
    expect(screen.queryByTestId("booking-waiting")).toBeNull();
  });

  /** Scenario: Booking in the console (after Ella Reyes confirms). */
  it("shows a booked loan: the reference, interest, 24 instalments of ₱8,050.00, the disbursement, each marked Simulated", () => {
    render(
      <BookingCard
        application={application({
          status: "BOOKED",
          booking: mariaChecked,
          loanAccount: mariaLoan,
          disbursement: mariaDisbursement,
        })}
      />,
    );

    const account = screen.getByTestId("loan-account");
    expect(account.textContent).toContain("LN-000001");
    expect(account.textContent).toContain("₱43,200.00");
    expect(account.textContent).toContain("₱193,200.00");
    expect(within(account).getAllByText("Simulated").length).toBeGreaterThan(0);
    const rows = screen.getAllByTestId("instalment-row");
    expect(rows).toHaveLength(24);
    expect(rows.every((row) => row.textContent?.includes("₱8,050.00"))).toBe(
      true,
    );
    expect(screen.queryByTestId("last-instalment-note")).toBeNull();
    const released = screen.getByTestId("disbursement");
    expect(released.textContent).toContain("₱150,000.00");
    expect(released.textContent).toContain("DSB-000001");
    expect(within(released).getByText("Simulated")).toBeTruthy();
    // A booked loan offers nothing more, and nothing failed.
    expect(links()).toEqual([]);
    expect(screen.queryByTestId("booking-failure")).toBeNull();
    expect(screen.queryByTestId("booking-earlier-attempt")).toBeNull();
    expect(text("booking")).toContain("Checked by Ella Reyes");
  });

  it("names the terms as what was booked once the loan is booked, and as what is to be booked before", () => {
    const { unmount } = render(
      <BookingCard
        application={application({
          status: "BOOKED",
          booking: mariaChecked,
          loanAccount: mariaLoan,
          disbursement: mariaDisbursement,
        })}
      />,
    );
    expect(text("booking")).toContain("Booked₱150,000.00");
    expect(text("booking")).not.toContain("To be booked");
    unmount();

    render(
      <BookingCard
        application={application({
          status: "BOOKING_PENDING_CHECK",
          booking: mariaChecked,
        })}
      />,
    );
    expect(text("booking")).toContain("To be booked₱150,000.00");
  });

  /** Scenario: The receiving account on a booked loan (edition 2.0). */
  it("in edition 2.0 the disbursement reads where the funds went, marked Simulated; in edition 1.0 it has no such line", () => {
    const booked = (disbursement: typeof mariaDisbursement) =>
      render(
        <BookingCard
          application={application({
            status: "BOOKED",
            booking: mariaChecked,
            loanAccount: mariaLoan,
            disbursement,
          })}
        />,
      );

    const two = booked({
      ...mariaDisbursement,
      receivingAccountReference: "SAV-10004821",
    });
    expect(screen.getByTestId("disbursement-account").textContent).toBe(
      "Released to the savings account ending 4821",
    );
    expect(
      within(screen.getByTestId("disbursement")).getByText("Simulated"),
    ).toBeTruthy();
    two.unmount();

    booked(mariaDisbursement);
    expect(screen.queryByTestId("disbursement-account")).toBeNull();
  });

  /** Scenario: A schedule whose last instalment differs. */
  it("shows all 36 instalments of a loan whose last one differs, and says why", () => {
    render(
      <BookingCard
        application={application({
          status: "BOOKED",
          booking: { ...mariaChecked, amountCentavos: 12_000_000 },
          loanAccount: joelLoan,
          disbursement: { ...mariaDisbursement, amountCentavos: 12_000_000 },
        })}
      />,
    );

    const rows = screen.getAllByTestId("instalment-row");
    expect(rows).toHaveLength(36);
    expect(
      rows.slice(0, 35).every((row) => row.textContent?.includes("₱5,253.33")),
    ).toBe(true);
    expect(rows[35].textContent).toContain("₱5,253.45");
    expect(rows[35].getAttribute("data-differs")).toBe("true");
    expect(rows.filter((row) => row.getAttribute("data-differs"))).toHaveLength(
      1,
    );
    expect(text("last-instalment-note")).toMatch(
      /^The last instalment takes what is left after rounding/,
    );
    const account = screen.getByTestId("loan-account").textContent;
    expect(account).toContain("₱69,120.00");
    expect(account).toContain("₱189,120.00");
  });

  /** Scenario: A failed booking in the console. */
  it("shows a failed booking: Booking failed, which service did not answer, that retrying is safe, marked Simulated, and Retry", () => {
    render(
      <BookingCard
        application={application({
          status: "BOOKING_FAILED",
          booking: mariaFailed,
          bookingActions: mayRetry,
        })}
      />,
    );

    const failure = screen.getByTestId("booking-failure");
    expect(failure.getAttribute("role")).toBe("alert");
    expect(failure.textContent).toContain("Booking failed");
    expect(text("booking-failure-what")).toBe(
      "Core banking did not answer. Lending has recorded no loan.",
    );
    expect(text("booking-failure-retry")).toBe(
      "Retrying is safe: the same request is sent again with the same key, so nothing can be opened or released twice.",
    );
    expect(within(failure).getByText("Simulated")).toBeTruthy();
    expect(links()).toEqual([["Retry", `/applications/${APP}/booking/retry`]]);
    expect(screen.queryByTestId("loan-account")).toBeNull();
    expect(screen.queryByTestId("disbursement")).toBeNull();
    // The check stands.
    expect(text("booking")).toContain("Checked by Ella Reyes");
  });

  it("shows, on a loan booked by a retry, the failure as an earlier attempt and not as the state of the booking", () => {
    render(
      <BookingCard
        application={application({
          status: "BOOKED",
          booking: mariaBookedOnRetry,
          loanAccount: mariaLoan,
          disbursement: mariaDisbursement,
        })}
      />,
    );

    expect(screen.queryByTestId("booking-failure")).toBeNull();
    const earlier = screen.getByTestId("booking-earlier-attempt");
    expect(earlier.textContent).toContain(
      "An earlier attempt failed because core banking did not answer.",
    );
    expect(within(earlier).getByText("Simulated")).toBeTruthy();
    expect(text("booking")).toContain("2 attempts");
    expect(screen.getAllByTestId("loan-account")).toHaveLength(1);
  });

  /** Scenario: An answer that did not agree in the console. */
  it("does not promise that a retry helps when a service’s answer did not agree", () => {
    render(
      <BookingCard
        application={application({
          status: "BOOKING_FAILED",
          booking: { ...mariaFailed, lastFailure: coreDidNotAgree },
          bookingActions: mayRetry,
        })}
      />,
    );

    expect(text("booking-failure-what")).toBe(
      "Core banking's answer did not agree with the booking, so no funds were requested. Lending has recorded no loan.",
    );
    expect(text("booking-failure-retry")).toMatch(
      /cannot succeed until core banking's answer is corrected/,
    );
    expect(screen.getByTestId("booking-failure").textContent).not.toMatch(
      /did not answer/,
    );
  });

  it("shows a loan officer or an approver the loan and no action", () => {
    render(
      <BookingCard
        application={application({
          status: "BOOKED",
          booking: mariaChecked,
          loanAccount: mariaLoan,
          disbursement: mariaDisbursement,
          bookingActions: NO_BOOKING_ACTIONS,
        })}
      />,
    );

    expect(screen.getAllByTestId("instalment-row")).toHaveLength(24);
    expect(screen.queryByTestId("booking-actions")).toBeNull();
  });
});
