import { expect, test, type Page } from "@playwright/test";
import {
  armFailure,
  book,
  expectNoSidewaysScroll,
  expectNothingArmed,
  field,
  part,
  saveDraft,
  signInAs,
  status,
  submitDraft,
  submitFor,
  takeAct,
} from "./support";
import {
  applyInApp,
  failOutsideOnce,
  inApp,
  nothingSet,
  openApp,
  openInConsole,
  pesos,
  profileOf,
  recommendTerms,
  signOfferInApp,
} from "./support-v2";

/**
 * Edition 2.0: the staff console's own flows, with the borrower's journey
 * switched on. What the console of edition 1.0 is tested for (a
 * staff-assisted application, an authority limit, a decline, a return, a
 * service that fails and its retry), here with what edition 2.0 adds to
 * each: policy v2, an offer the borrower signs in the app, a checklist
 * before booking, and funds released to the borrower's account. A real
 * browser against the Docker Compose stack.
 *
 * The PRD's F3 (a staff-assisted application with an income mismatch) and
 * F6 (an automatic decline) are the first and the last of these.
 *
 * Specs: openspec/specs/credit-decision, referral-review, borrower-offer
 * and booking.
 */
const VERIFIED = {
  code: "RV-INCOME-VERIFIED",
  rationale: "Three months of payslips confirm the income on file.",
};

test.describe("Edition 2.0: the staff console's flows, with the borrower's journey", () => {
  test.beforeEach(async ({ request }) => {
    await nothingSet(request);
  });
  test.afterEach(async ({ page, request }) => {
    await nothingSet(request);
    await signInAs(page, "paolo");
    await expectNothingArmed(page);
  });

  test("F3: a staff-assisted application with an income mismatch is referred, recommended, stopped at Ben Castro's authority, escalated, approved by Rina Aquino, signed in the app and released to the account", async ({
    page,
    request,
  }) => {
    const before = (await profileOf(request, "maria")).account.balanceCentavos;

    // The loan officer captures it for the customer, who declares more
    // than the bank has on file for her.
    await signInAs(page, "paolo");
    await page.goto("/applications/new");
    await part(page, "applicant-choice").filter({ hasText: "Maria Santos" }).click();
    await page.waitForURL(/applicantId=/);
    await field(page, "Amount (₱)").fill("300,000");
    await field(page, "Tenor (months)").fill("36");
    await field(page, "Declared monthly income (₱)").fill("95,000");
    await field(page, "Credit bureau check").check();
    await field(page, /^Data processing/).check();
    await field(page, "Terms and conditions").check();
    await page.getByRole("button", { name: "Save draft" }).click();
    await page.waitForURL(/\/applications\/[0-9a-f-]{36}/);
    const application = {
      path: new URL(page.url()).pathname,
      reference: await part(page, "application-reference").innerText(),
    };
    await expect(part(page, "application-channel")).toHaveText("Staff-assisted");
    await submitDraft(page);

    // Referred, for the income alone.
    await expect(status(page)).toHaveText("Referred for review");
    await expect(part(page, "decision-policy")).toHaveText("Policy v2");
    const reasons = part(page, "decision-reasons");
    await expect(reasons).toContainText("R-INCOME-MISMATCH");
    await expect(reasons).not.toContainText("R-THIN-FILE");
    await expect(
      part(page, "decision-rules")
        .getByTestId("decision-rule")
        .filter({ hasText: "Declared income at most 10% above the income on file" }),
    ).toContainText("₱95,000.00 declared against ₱78,000.00 on file");
    await expect(part(page, "offer-card")).toHaveCount(0);
    await expectNoSidewaysScroll(page);

    // The officer recommends, with the reason the verified income gives.
    await recommendTerms(page, application, "300,000", "36", VERIFIED);
    await expect(status(page)).toHaveText("Recommended, awaiting approval");

    // ₱300,000 is above Ben Castro's ₱250,000: he cannot approve it.
    await signInAs(page, "ben");
    await page.goto(application.path);
    await expect(part(page, "review-blocked")).toContainText(
      "₱300,000.00 is above your authority of ₱250,000.00",
    );
    await expect(page.getByRole("link", { name: "Approve" })).toHaveCount(0);
    await takeAct(page, application, "Escalate", "Confirm and escalate");
    await expect(status(page)).toHaveText("Escalated to a higher authority");

    // Rina Aquino approves, and the offer is prepared for the borrower.
    await signInAs(page, "rina");
    await takeAct(page, application, "Approve", "Confirm and approve");
    await expect(status(page)).toHaveText("Approved");
    await expect(part(page, "offer-state")).toHaveText(
      "Sent to the borrower, awaiting acceptance",
    );
    await expect(part(page, "offer-terms")).toContainText("₱300,000.00");
    await expect(part(page, "offer-account")).toHaveText(
      "Savings account ending 4821",
    );

    // An application captured by staff is signed in the app too.
    await signOfferInApp(page, "maria");

    // Loan operations book it, and the funds reach her account.
    await signInAs(page, "marco");
    await page.goto(application.path);
    await expect(status(page)).toHaveText("Ready for booking");
    await book(page, application);
    await expect(status(page)).toHaveText("Booked");
    await expect(part(page, "disbursement-account")).toHaveText(
      "Released to the savings account ending 4821",
    );
    await expect(part(page, "instalment-row")).toHaveCount(36);
    expect((await profileOf(request, "maria")).account.balanceCentavos).toBe(
      before + 30_000_000,
    );
    await expectNoSidewaysScroll(page);
  });

  test("an approver declines Nico Villareal's referred application with a reason, and his page says only \"Not approved\"", async ({
    page,
  }) => {
    await openApp(page, "nico");
    const reference = await applyInApp(page, "₱200,000", "24 months");

    await signInAs(page, "paolo");
    const application = await openInConsole(page, reference);
    await expect(status(page)).toHaveText("Referred for review");
    await expect(part(page, "decision-reasons")).toContainText("R-DTI");
    await recommendTerms(page, application, "200,000", "24");
    await expect(status(page)).toHaveText("Recommended, awaiting approval");

    await signInAs(page, "rina");
    await page.goto(application.path);
    await page.getByRole("link", { name: "Decline", exact: true }).click();
    await field(page, "Reason").selectOption("RV-AFFORDABILITY");
    await field(page, "Note").fill("Obligations take too much of the income.");
    await page.getByRole("button", { name: "Confirm and decline" }).click();
    await page.waitForURL((url) => url.pathname === application.path);
    await expect(status(page)).toHaveText("Declined");
    await expect(part(page, "offer-card")).toHaveCount(0);

    await openApp(page, "nico");
    await expect(inApp(page, "application-reference")).toHaveText(reference);
    await expect(inApp(page, "application-status")).toHaveText("Not approved");
    await expect(inApp(page, "screen")).not.toContainText(
      /affordab|obligation|RV-|R-DTI|score|grade/i,
    );
    await expect(inApp(page, "offer-link")).toHaveCount(0);
  });

  test("an approver returns Joel Reyes's case to the loan officer, who recommends again; approved, it is offered to him", async ({
    page,
  }) => {
    await openApp(page, "joel");
    const reference = await applyInApp(page, "₱200,000", "36 months");

    await signInAs(page, "paolo");
    const application = await openInConsole(page, reference);
    await recommendTerms(page, application, "120,000", "36", VERIFIED);

    await signInAs(page, "rina");
    await page.goto(application.path);
    await page.getByRole("link", { name: "Return to the loan officer" }).click();
    await field(page, "Note").fill("Please confirm the employment date.");
    await page.getByRole("button", { name: "Confirm and return" }).click();
    await page.waitForURL((url) => url.pathname === application.path);

    await signInAs(page, "paolo");
    await page.goto(application.path);
    await expect(status(page)).toHaveText("Referred for review");
    await expect(part(page, "case-history")).toContainText(
      "Please confirm the employment date.",
    );
    // Nothing is offered to the borrower while the case is back with him.
    await expect(part(page, "offer-card")).toHaveCount(0);
    await recommendTerms(page, application, "100,000", "36");

    await signInAs(page, "rina");
    await takeAct(page, application, "Approve", "Confirm and approve");
    await expect(status(page)).toHaveText("Approved");
    await expect(part(page, "offer-state")).toHaveText(
      "Sent to the borrower, awaiting acceptance",
    );
    await expect(part(page, "offer-terms")).toContainText("₱100,000.00");

    await openApp(page, "joel");
    await expect(inApp(page, "application-status")).toHaveText("Offer ready");
  });

  test("Rafael Gomez asks for ₱400,000 in the app, above the automatic limit: referred, recommended at ₱300,000, and his counter-offer is for ₱300,000", async ({
    page,
  }) => {
    await openApp(page, "rafael");
    const reference = await applyInApp(page, "₱400,000", "36 months");
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-status")).toHaveText("Received");

    await signInAs(page, "paolo");
    const application = await openInConsole(page, reference);
    await expect(status(page)).toHaveText("Referred for review");
    await expect(part(page, "decision-reasons")).toContainText("R-AMOUNT");
    await expect(part(page, "decision-terms")).toContainText("₱300,000.00");
    await recommendTerms(page, application, "300,000", "36");

    await signInAs(page, "rina");
    await takeAct(page, application, "Approve", "Confirm and approve");
    await expect(status(page)).toHaveText("Approved");

    await openApp(page, "rafael");
    await expect(inApp(page, "application-status")).toHaveText("Offer ready");
    await inApp(page, "offer-link").click();
    await expect(inApp(page, "offer-amount")).toHaveText("₱300,000.00");
    await expect(inApp(page, "offer-tenor")).toHaveText("36 months");
    await expect(inApp(page, "offer-account")).toHaveText(
      "Savings account ending 9047",
    );
    await expectNoSidewaysScroll(page);
  });

  test("the credit bureau is down when Paolo Tan submits: referred with no score; the decision run again approves, and the offer is prepared", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    await armFailure(page, /credit bureau/i, "outage");
    const application = await submitFor(page, "Maria Santos", "150,000", "24");

    await expect(status(page)).toHaveText("Referred for review");
    await expect(part(page, "decision-reasons")).toContainText(
      "R-BUREAU-UNAVAILABLE",
    );
    await expect(part(page, "decision-score")).toHaveText(
      "No score was calculated.",
    );
    await expect(part(page, "offer-card")).toHaveCount(0);

    await page.getByRole("button", { name: "Run the decision again" }).click();
    await expect(status(page)).toHaveText("Approved automatically");
    await expect(part(page, "decision-score")).toHaveText("Score 742, grade A");
    // An approval by a decision run again is offered to the borrower too.
    await page.goto(application.path);
    await expect(part(page, "offer-state")).toHaveText(
      "Sent to the borrower, awaiting acceptance",
    );
    await expect(part(page, "decision-row")).toHaveCount(2);
  });

  test("the customer profile service is down when the decision asks for the income on file: referred, and decided once it is run again", async ({
    page,
    request,
  }) => {
    await signInAs(page, "paolo");
    const application = await saveDraft(page, "Maria Santos", "150,000", "24");
    // Lending meets this failure when it asks for the income on file.
    await failOutsideOnce(request, "customer-profile", "OUTAGE");
    await submitDraft(page);

    await expect(status(page)).toHaveText("Referred for review");
    await expect(part(page, "decision-reasons")).toContainText(
      "R-PROFILE-UNAVAILABLE",
    );
    await expect(part(page, "decision-reasons")).toContainText(
      "The customer profile service did not answer.",
    );

    await page.getByRole("button", { name: "Run the decision again" }).click();
    await expect(status(page)).toHaveText("Approved automatically");
    await page.goto(application.path);
    await expect(part(page, "offer-state")).toHaveText(
      "Sent to the borrower, awaiting acceptance",
    );
  });

  test("core banking times out when the booking is checked: the booking fails, nothing reaches the account, and the retry books and releases once", async ({
    page,
    request,
  }) => {
    const before = (await profileOf(request, "maria")).account.balanceCentavos;
    await signInAs(page, "paolo");
    const application = await submitFor(page, "Maria Santos", "150,000", "24");
    await expect(status(page)).toHaveText("Approved automatically");
    await signOfferInApp(page, "maria");

    await signInAs(page, "marco");
    await takeAct(
      page,
      application,
      "Submit for booking",
      "Confirm and submit for booking",
    );
    const key = await part(page, "booking-key").innerText();

    await signInAs(page, "ella");
    await armFailure(page, /core banking/i, "timeout");
    await takeAct(page, application, "Check and book", "Confirm, check and book");
    await expect(status(page)).toHaveText("Booking failed");
    await expect(part(page, "booking-failure-what")).toHaveText(
      "Core banking did not answer. Lending has recorded no loan.",
    );
    await expect(part(page, "loan-account")).toHaveCount(0);
    // No funds were asked for: the account is as it was.
    expect((await profileOf(request, "maria")).account.balanceCentavos).toBe(
      before,
    );

    await takeAct(page, application, "Retry", "Confirm and retry");
    await expect(status(page)).toHaveText("Booked");
    await expect(part(page, "booking-key")).toHaveText(key);
    await expect(part(page, "booking")).toContainText("2 attempts");
    await expect(part(page, "disbursement-account")).toHaveText(
      "Released to the savings account ending 4821",
    );
    expect((await profileOf(request, "maria")).account.balanceCentavos).toBe(
      before + 15_000_000,
    );

    await openApp(page, "maria");
    await expect(inApp(page, "application-status")).toHaveText("Released");
    await expect(inApp(page, "account-balance")).toHaveText(
      pesos(before + 15_000_000),
    );
  });

  test("the disbursement service is down when the booking is checked: the booking fails with nothing released, and its maker retries it", async ({
    page,
    request,
  }) => {
    const before = (await profileOf(request, "joel")).account.balanceCentavos;
    await openApp(page, "joel");
    const reference = await applyInApp(page, "₱200,000", "36 months");
    await signInAs(page, "paolo");
    const application = await openInConsole(page, reference);
    await recommendTerms(page, application, "120,000", "36", VERIFIED);
    await signInAs(page, "rina");
    await takeAct(page, application, "Approve", "Confirm and approve");
    await signOfferInApp(page, "joel");

    await signInAs(page, "marco");
    await takeAct(
      page,
      application,
      "Submit for booking",
      "Confirm and submit for booking",
    );
    // Whoever submitted a booking cannot check it.
    await expect(
      page.getByRole("link", { name: "Check and book" }),
    ).toHaveCount(0);

    await signInAs(page, "ella");
    await armFailure(page, /disbursement/i, "outage");
    await takeAct(page, application, "Check and book", "Confirm, check and book");
    await expect(status(page)).toHaveText("Booking failed");
    await expect(part(page, "booking-failure-what")).toContainText(
      "The disbursement service did not answer.",
    );
    expect((await profileOf(request, "joel")).account.balanceCentavos).toBe(
      before,
    );

    await signInAs(page, "marco");
    await takeAct(page, application, "Retry", "Confirm and retry");
    await expect(status(page)).toHaveText("Booked");
    await expect(part(page, "disbursement-account")).toHaveText(
      "Released to the savings account ending 7356",
    );
    expect((await profileOf(request, "joel")).account.balanceCentavos).toBe(
      before + 12_000_000,
    );
  });

  test("F6: Ramon Cruz is declined at once on a sanctions match, whoever captures the application; the case offers nothing, and his page gives no reason", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    const application = await submitFor(page, "Ramon Cruz", "50,000", "12");

    await expect(status(page)).toHaveText("Declined");
    await expect(part(page, "decision-policy")).toHaveText("Policy v2");
    await expect(part(page, "decision-reasons")).toContainText("K-SANCTIONS");
    await expect(part(page, "decision-score")).toHaveText(
      "No score was calculated.",
    );
    // Read-only: nothing to recommend, run again, offer or book.
    for (const act of ["Recommend", "Approve", "Submit for booking"]) {
      await expect(page.getByRole("link", { name: act })).toHaveCount(0);
    }
    await expect(
      page.getByRole("button", { name: "Run the decision again" }),
    ).toHaveCount(0);
    await expect(part(page, "offer-card")).toHaveCount(0);
    await expectNoSidewaysScroll(page);

    // Loan operations never see it: it is not theirs to book.
    await signInAs(page, "marco");
    await page.goto("/bookings");
    await expect(
      page.getByRole("heading", { name: "Bookings" }),
    ).toBeVisible();
    await expect(
      part(page, "booking-row").filter({ hasText: application.reference }),
    ).toHaveCount(0);

    await openApp(page, "ramon");
    await expect(inApp(page, "application-reference")).toHaveText(
      application.reference,
    );
    await expect(inApp(page, "application-status")).toHaveText("Not approved");
    await expect(inApp(page, "application-sentence")).toHaveText(
      "We are not able to offer you this loan.",
    );
  });
});
