// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChecklistLine } from "@/lib/offers";
import { joelOffer, mariaOffer, mariaSigned } from "@/test-support/offers";
import { BookingCard } from "./booking-card";
import { OfferCard } from "./offer-card";

// The button is a form's: what it does when pressed is the action's test.
vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  useFormStatus: () => ({ pending: false }),
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => <a href={href}>{children}</a>,
}));

afterEach(cleanup);

type Shown = Parameters<typeof OfferCard>[0]["application"];
const text = (testId: string) => screen.getByTestId(testId).textContent;
const prepare = () => Promise.resolve();
const line = (
  id: string,
  label: string,
  met: boolean,
  detail: string,
  at: string | null = null,
): ChecklistLine => ({ id, label, met, detail, at });
const awaitingLines = [
  line(
    "APPROVAL",
    "Approval complete",
    true,
    "Approved automatically by policy v2.",
  ),
  line(
    "OFFER_ACCEPTED",
    "Offer accepted by the borrower",
    false,
    "Waiting for the borrower to accept.",
  ),
  line(
    "AGREEMENT_SIGNED",
    "Loan agreement signed",
    false,
    "Waiting for the borrower to sign.",
  ),
  line(
    "RECEIVING_ACCOUNT",
    "Receiving account on file",
    true,
    "The funds go to the account ending 4821.",
  ),
];
const signedLines = [
  awaitingLines[0],
  line(
    "OFFER_ACCEPTED",
    "Offer accepted by the borrower",
    true,
    "Accepted by the borrower.",
    "2026-12-01T02:06:00.000Z",
  ),
  line(
    "AGREEMENT_SIGNED",
    "Loan agreement signed",
    true,
    "Signed: signature SIG-000001.",
    "2026-12-01T02:05:00.000Z",
  ),
  awaitingLines[3],
];
const sentDocument = {
  kind: "LOAN_AGREEMENT",
  title: "Loan agreement and disclosure statement",
  state: "SENT_FOR_SIGNATURE" as const,
  envelopeReference: "ENV-000001",
  signatureReference: null,
  signedAt: null,
  hasFile: false,
  provider: { provider: "simulated-e-signature", mode: "simulated" },
};
const awaiting: Shown = {
  status: "AUTO_APPROVED",
  offer: mariaOffer,
  documents: [sentDocument],
  checklist: awaitingLines,
  canPrepareOffer: false,
  offerNotPrepared: null,
};
const lines = () =>
  screen.getAllByTestId("checklist-line").map((item) => ({
    met: item.getAttribute("data-met"),
    text: item.textContent ?? "",
  }));

/**
 * Spec: openspec/changes/add-borrower-journey/specs/borrower-offer,
 * "Console offer, documents and checklist".
 */
describe("OfferCard", () => {
  /** Scenario: An offer awaiting the borrower in the console. */
  it("an offer awaiting the borrower: its terms and cost, her account, the agreement sent for signature, and two lines met, two waiting for her", () => {
    render(<OfferCard application={awaiting} prepareAction={prepare} />);

    expect(text("offer-state")).toBe(
      "Sent to the borrower, awaiting acceptance",
    );
    expect(text("offer-terms")).toBe(
      "₱150,000.00 over 24 months at 1.20% a month",
    );
    expect(text("offer-cost")).toBe(
      "₱193,200.00 to repay in 24 instalments of ₱8,050.00",
    );
    expect(text("offer-account")).toBe("Savings account ending 4821");
    expect(text("document-state")).toBe("Sent for signature");
    expect(screen.getByTestId("document").textContent).toContain(
      "Envelope ENV-000001",
    );
    expect(screen.getByTestId("document").textContent).toContain(
      "No file is kept",
    );
    expect(lines().map((one) => one.met)).toEqual(["yes", "no", "no", "yes"]);
    expect(lines()[1].text).toContain("Waiting for the borrower to accept.");
    expect(text("checklist-summary")).toContain("2 of 4 lines are met");
    // Each part that a simulated service produced says so.
    expect(
      within(screen.getByTestId("offer-card")).getByText("Simulated"),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId("documents-card")).getByText("Simulated"),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Prepare the offer" }),
    ).toBeNull();
  });

  /** Scenario: The supervisor is told what an approved application is waiting for. */
  it("says the application is waiting for the borrower to accept and sign", () => {
    render(<OfferCard application={awaiting} prepareAction={prepare} />);

    expect(text("offer-waiting")).toBe(
      "This application is waiting for the borrower to accept the offer and sign the agreement. It cannot be booked until then.",
    );
  });

  /** Scenario: A signed offer in the console. */
  it("a signed offer: accepted, the agreement signed with its reference, and four lines met", () => {
    render(
      <OfferCard
        application={{
          ...awaiting,
          status: "READY_FOR_BOOKING",
          offer: mariaSigned,
          documents: [
            {
              ...sentDocument,
              state: "SIGNED",
              signatureReference: "SIG-000001",
              signedAt: "2026-12-01T02:05:00.000Z",
            },
          ],
          checklist: signedLines,
        }}
        prepareAction={prepare}
      />,
    );

    expect(text("offer-state")).toBe("Accepted and signed by the borrower");
    expect(text("document-state")).toMatch(/^Signed on /);
    expect(screen.getByTestId("document").textContent).toContain(
      "signature SIG-000001",
    );
    expect(lines().map((one) => one.met)).toEqual(["yes", "yes", "yes", "yes"]);
    expect(text("checklist-summary")).toContain("All 4 lines are met");
    expect(screen.queryByTestId("offer-waiting")).toBeNull();
  });

  /** Scenario: An offer whose last instalment differs. */
  it("Joel Reyes's offer names the last instalment that differs", () => {
    render(
      <OfferCard
        application={{ ...awaiting, status: "APPROVED", offer: joelOffer }}
        prepareAction={prepare}
      />,
    );

    expect(text("offer-cost")).toBe(
      "₱189,120.00 to repay in 35 instalments of ₱5,253.33 and a last one of ₱5,253.45",
    );
  });

  /** Scenario: Preparing an offer in the console. */
  it("with no offer: says why, lists no documents, and offers to prepare one only when the API says the user may", () => {
    const withoutOffer: Shown = {
      status: "AUTO_APPROVED",
      offer: null,
      documents: [],
      checklist: [
        awaitingLines[0],
        line(
          "OFFER_ACCEPTED",
          "Offer accepted by the borrower",
          false,
          "No offer has been prepared.",
        ),
        line(
          "AGREEMENT_SIGNED",
          "Loan agreement signed",
          false,
          "No offer has been prepared.",
        ),
        line(
          "RECEIVING_ACCOUNT",
          "Receiving account on file",
          false,
          "No offer has been prepared.",
        ),
      ],
      canPrepareOffer: true,
      offerNotPrepared:
        "Offer not prepared: the e-signature service did not answer (outage).",
    };
    const { unmount } = render(
      <OfferCard application={withoutOffer} prepareAction={prepare} />,
    );

    expect(text("offer-state")).toBe("No offer has been prepared.");
    expect(text("offer-waiting")).toContain(
      "the e-signature service did not answer (outage)",
    );
    expect(screen.getByTestId("no-documents")).toBeTruthy();
    expect(lines().map((one) => one.met)).toEqual(["yes", "no", "no", "no"]);
    expect(
      screen.getByRole("button", { name: "Prepare the offer" }),
    ).toBeTruthy();
    unmount();

    // A loan officer sees the same, without the button.
    render(
      <OfferCard
        application={{ ...withoutOffer, canPrepareOffer: false }}
        prepareAction={prepare}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Prepare the offer" }),
    ).toBeNull();
  });

  /** Scenario: Nothing of this in edition 1.0. */
  it("renders nothing in edition 1.0, where an application carries no offer part, and nothing before approval", () => {
    const one = render(
      <OfferCard
        application={{ status: "AUTO_APPROVED" }}
        prepareAction={prepare}
      />,
    );
    expect(one.container.textContent).toBe("");
    one.unmount();

    const referred = render(
      <OfferCard
        application={{
          status: "REFERRED",
          offer: null,
          documents: [],
          checklist: null,
        }}
        prepareAction={prepare}
      />,
    );
    expect(referred.container.textContent).toBe("");
  });
});

/**
 * Spec: booking, "An earlier scenario's approved application is a ready
 * one in edition 2.0".
 */
describe("BookingCard, in edition 2.0", () => {
  const NONE = { actions: [], blocked: null };
  const booking = {
    id: "a7a3e776-f516-411b-afbb-c3db348cadc2",
    booking: null,
    loanAccount: null,
    disbursement: null,
  };

  /** Scenario: The Bookings list of edition 2.0 offers the submission for a ready application. */
  it("offers Submit for booking for a ready application, and not for one whose offer awaits the borrower", () => {
    const ready = render(
      <BookingCard
        application={{
          ...booking,
          status: "READY_FOR_BOOKING",
          bookingActions: { actions: ["SUBMIT"], blocked: null },
          offer: mariaSigned,
        }}
      />,
    );
    expect(
      screen.getByRole("link", { name: "Submit for booking" }),
    ).toBeTruthy();
    ready.unmount();

    const awaitingBorrower = render(
      <BookingCard
        application={{
          ...booking,
          status: "AUTO_APPROVED",
          bookingActions: NONE,
          offer: mariaOffer,
        }}
      />,
    );
    // It says nothing of booking: the offer card says what it waits for.
    expect(awaitingBorrower.container.textContent).toBe("");
  });

  it("tells the supervisor a ready application is waiting for a loan operations user", () => {
    render(
      <BookingCard
        application={{
          ...booking,
          status: "READY_FOR_BOOKING",
          bookingActions: NONE,
          offer: mariaSigned,
        }}
      />,
    );

    expect(screen.getByTestId("booking-waiting").textContent).toBe(
      "The borrower has accepted and signed. This application is waiting for a loan operations user to submit it for booking.",
    );
  });
});
