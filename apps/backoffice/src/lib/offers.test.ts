import { describe, expect, it } from "vitest";
import { bookingWaitingText } from "./bookings";
import { formatDateTime } from "./format";
import { joelOffer, mariaOffer, mariaSigned } from "@/test-support/offers";
import {
  type CaseDocument,
  checklistSummary,
  type ChecklistLine,
  costText,
  describeDocument,
  describeOffer,
  offerNotice,
  offerWaitingText,
} from "./offers";

/**
 * The offer, the documents and the checklist, in the console's words.
 *
 * Spec: openspec/changes/add-borrower-journey/specs/borrower-offer,
 * "Console offer, documents and checklist".
 */
describe("an offer, in words", () => {
  it("Maria Santos's: the terms, the cost in equal instalments, the account by its last four characters, and that it awaits her", () => {
    expect(describeOffer(mariaOffer)).toEqual({
      state: "Sent to the borrower, awaiting acceptance",
      terms: "₱150,000.00 over 24 months at 1.20% a month",
      cost: "₱193,200.00 to repay in 24 instalments of ₱8,050.00",
      interest: "₱43,200.00",
      account: "Savings account ending 4821",
      agreement: "Sent to Maria Santos for signature, envelope ENV-000001",
      prepared: `Prepared on ${formatDateTime(mariaOffer.preparedAt)}`,
    });
  });

  it("Joel Reyes's: a last instalment that differs is named", () => {
    expect(costText(joelOffer.cost)).toBe(
      "₱189,120.00 to repay in 35 instalments of ₱5,253.33 and a last one of ₱5,253.45",
    );
    expect(describeOffer(joelOffer).terms).toBe(
      "₱120,000.00 over 36 months at 1.60% a month",
    );
  });

  it("once signed: accepted, with who signed, when, and the signature reference", () => {
    const words = describeOffer(mariaSigned);

    expect(words.state).toBe("Accepted and signed by the borrower");
    expect(words.agreement).toBe(
      `Signed by Maria Santos on ${formatDateTime("2026-12-01T02:05:00.000Z")}, signature SIG-000001`,
    );
  });
});

describe("a document, in words", () => {
  const sent: CaseDocument = {
    kind: "LOAN_AGREEMENT",
    title: "Loan agreement and disclosure statement",
    state: "SENT_FOR_SIGNATURE",
    envelopeReference: "ENV-000001",
    signatureReference: null,
    signedAt: null,
    hasFile: false,
    provider: { provider: "simulated-e-signature", mode: "simulated" },
  };

  it("sent for signature, with its envelope, and no file", () => {
    expect(describeDocument(sent)).toEqual({
      title: "Loan agreement and disclosure statement",
      state: "Sent for signature",
      reference: "Envelope ENV-000001",
      file: "No file is kept: the document is a record at the simulated e-signature service.",
    });
  });

  it("signed, with when and under which signature", () => {
    const words = describeDocument({
      ...sent,
      state: "SIGNED",
      signatureReference: "SIG-000001",
      signedAt: "2026-12-01T02:05:00.000Z",
    });

    expect(words.state).toBe(
      `Signed on ${formatDateTime("2026-12-01T02:05:00.000Z")}`,
    );
    expect(words.reference).toBe("Envelope ENV-000001, signature SIG-000001");
  });
});

describe("the checklist, in words", () => {
  const line = (met: boolean): ChecklistLine => ({
    id: "x",
    label: "x",
    met,
    detail: "x",
    at: null,
  });

  it("says how many lines are met, and whether the application can be booked", () => {
    expect(
      checklistSummary([line(true), line(true), line(false), line(false)]),
    ).toBe("2 of 4 lines are met. The application cannot be booked yet.");
    expect(
      checklistSummary([line(true), line(true), line(true), line(true)]),
    ).toBe(
      "All 4 lines are met. The application can be submitted for booking.",
    );
  });
});

describe("what an approved application is waiting for", () => {
  it("the borrower, while the offer awaits her", () => {
    expect(
      offerWaitingText({ status: "AUTO_APPROVED", offer: mariaOffer }),
    ).toBe(
      "This application is waiting for the borrower to accept the offer and sign the agreement. It cannot be booked until then.",
    );
  });

  it("an offer, when none could be prepared: why, and that it can be prepared again", () => {
    expect(
      offerWaitingText({
        status: "AUTO_APPROVED",
        offer: null,
        offerNotPrepared:
          "Offer not prepared: the e-signature service did not answer (outage).",
      }),
    ).toBe(
      "Offer not prepared: the e-signature service did not answer (outage). The application stays approved, and the offer can be prepared again.",
    );
    expect(offerWaitingText({ status: "APPROVED", offer: null })).toBe(
      "This application is approved, and no offer has been prepared for the borrower yet.",
    );
  });

  it("nothing, once signed, before approval, or in edition 1.0", () => {
    expect(
      offerWaitingText({ status: "READY_FOR_BOOKING", offer: mariaSigned }),
    ).toBeNull();
    expect(offerWaitingText({ status: "REFERRED", offer: null })).toBeNull();
    expect(offerWaitingText({ status: "AUTO_APPROVED" })).toBeNull();
  });

  it("booking does not say an approved application waits for loan operations, in edition 2.0", () => {
    const nothing = { actions: [], blocked: null };

    // Edition 1.0, as it always was.
    expect(bookingWaitingText("AUTO_APPROVED", nothing)).toBe(
      "This application is approved. It is waiting for a loan operations user to submit it for booking.",
    );
    // Edition 2.0: it waits for the borrower, and the offer says so.
    expect(bookingWaitingText("AUTO_APPROVED", nothing, true)).toBeNull();
    expect(bookingWaitingText("READY_FOR_BOOKING", nothing, true)).toBe(
      "The borrower has accepted and signed. This application is waiting for a loan operations user to submit it for booking.",
    );
    expect(
      bookingWaitingText(
        "READY_FOR_BOOKING",
        { actions: ["SUBMIT"], blocked: null },
        true,
      ),
    ).toBeNull();
  });
});

describe("a request to prepare an offer that did not go through", () => {
  it("is explained, and a request that went through says nothing", () => {
    expect(offerNotice("refused")?.text).toContain(
      "the application already has an offer",
    );
    expect(offerNotice("failed")?.text).toContain("failed while preparing");
    expect(offerNotice("unreachable")?.text).toContain("could not be reached");
    expect(offerNotice(undefined)).toBeNull();
    expect(offerNotice("something else")).toBeNull();
  });
});
