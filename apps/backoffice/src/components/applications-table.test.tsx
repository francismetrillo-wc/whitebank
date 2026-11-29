// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  actorRoleLabel,
  type ApplicationSummary,
  arrivalSentence,
  channelLabel,
  statusLabel,
} from "@/lib/applications";
import { formatDateTime } from "@/lib/format";
import { ApplicationsTable } from "./applications-table";

/**
 * The channel in the applications list and on an application's page.
 *
 * Spec: openspec/specs/channel-intake,
 * "Console channel".
 */
afterEach(cleanup);

const summary = (
  overrides: Partial<ApplicationSummary>,
): ApplicationSummary => ({
  id: "a7a3e776-f516-411b-afbb-c3db348cadc2",
  reference: "APP-000001",
  status: "AUTO_APPROVED",
  applicant: { id: "a1", reference: "APL-0001", fullName: "Maria Santos" },
  product: { code: "PL", name: "Personal Loan" },
  requestedAmountCentavos: 15_000_000,
  requestedTenorMonths: 24,
  createdAt: "2026-12-01T02:00:00.000Z",
  updatedAt: "2026-12-01T02:00:00.000Z",
  ...overrides,
});
const headings = () =>
  screen.getAllByRole("columnheader").map((cell) => cell.textContent);
const row = (reference: string) =>
  screen
    .getAllByTestId("application-row")
    .find((one) => within(one).queryByText(reference))!;

describe("the applications list", () => {
  it("shows each application's channel in edition 2.0", () => {
    render(
      <ApplicationsTable
        applications={[
          summary({ channel: "WHITEBANK_APP" }),
          summary({
            id: "b7a3e776-f516-411b-afbb-c3db348cadc2",
            reference: "APP-000002",
            status: "DRAFT",
            channel: "STAFF_ASSISTED",
            applicant: {
              id: "a2",
              reference: "APL-0002",
              fullName: "Joel Reyes",
            },
          }),
        ]}
      />,
    );

    expect(headings()).toEqual([
      "Reference",
      "Applicant",
      "Channel",
      "Amount",
      "Tenor",
      "Status",
      "Created",
    ]);
    expect(
      within(row("APP-000001")).getByTestId("application-channel").textContent,
    ).toBe("WhiteBank app (simulated)");
    expect(
      within(row("APP-000002")).getByTestId("application-channel").textContent,
    ).toBe("Staff-assisted");
  });

  it("has no channel column in edition 1.0, where an application carries none", () => {
    render(<ApplicationsTable applications={[summary({})]} />);

    expect(headings()).toEqual([
      "Reference",
      "Applicant",
      "Amount",
      "Tenor",
      "Status",
      "Created",
    ]);
    expect(screen.queryByTestId("application-channel")).toBeNull();
  });
});

describe("an application's page", () => {
  const opened = {
    applicant: { fullName: "Maria Santos" },
    createdBy: { fullName: "WhiteBank app (simulated)" },
    createdAt: "2026-12-01T02:00:00.000Z",
  };

  it("says an application from the app was sent by it on the customer's behalf", () => {
    expect(arrivalSentence({ ...opened, channel: "WHITEBANK_APP" })).toBe(
      `Sent by the WhiteBank app (simulated) on Maria Santos's behalf on ${formatDateTime(opened.createdAt)}.`,
    );
  });

  it("says a staff member's application was created by that staff member, in either edition", () => {
    const byPaolo = { ...opened, createdBy: { fullName: "Paolo Tan" } };
    const sentence = `Created by Paolo Tan on ${formatDateTime(opened.createdAt)}.`;

    expect(arrivalSentence({ ...byPaolo, channel: "STAFF_ASSISTED" })).toBe(
      sentence,
    );
    expect(arrivalSentence(byPaolo)).toBe(sentence);
  });

  it("puts the channels into words, and shows one it does not know as it is", () => {
    expect(channelLabel("STAFF_ASSISTED")).toBe("Staff-assisted");
    expect(channelLabel("WHITEBANK_APP")).toBe("WhiteBank app (simulated)");
    expect(channelLabel("BRANCH_KIOSK")).toBe("BRANCH_KIOSK");
  });

  it("names the borrower's app in the case history as what it is, not as staff", () => {
    expect(actorRoleLabel("CHANNEL_APP")).toBe("Borrower's app, not staff");
    expect(actorRoleLabel("LOAN_OFFICER")).toBe("Loan officer");
  });

  it("puts the status of edition 2.0 into words", () => {
    expect(statusLabel("READY_FOR_BOOKING")).toBe("Ready for booking");
  });

  it("says on a narrow screen that the table scrolls sideways, so that no column is out of sight unknown", () => {
    render(<ApplicationsTable applications={[summary({})]} />);

    const hint = screen.getByTestId("scroll-hint");
    expect(hint.textContent).toBe("Scroll sideways to see every column.");
    // Hidden from the width at which the whole table shows.
    expect(hint.className).toContain("sm:hidden");
  });
});
