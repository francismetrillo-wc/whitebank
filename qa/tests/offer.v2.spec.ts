import { expect, test, type Page } from "@playwright/test";
import {
  book,
  expectNoSidewaysScroll,
  part,
  signInAs,
  status,
  takeAct,
} from "./support";
import {
  applyInApp,
  borrowersApplication,
  eSignatureUrl,
  failESignatureOnce,
  inApp,
  loanServiceUrl,
  nothingSet,
  openApp,
  openInConsole,
  openOffer,
  recommendAt,
  setFailure,
} from "./support-v2";

/**
 * Edition 2.0: the offer, the borrower's signature and the pre-booking
 * checklist, in the borrower's page and in the staff console of the second
 * system. A real browser against the Docker Compose stack, with the real
 * simulated e-signature service and customer profile service behind it.
 *
 * Specs: openspec/specs/simulated-borrower-app
 * ("The offer screen", "The dashboard", "Notifications") and borrower-offer
 * ("Console offer, documents and checklist").
 */

/** The lines of the checklist on the screen that are met, and those that are not. */
const checklist = (page: Page) => ({
  met: part(page, "checklist-line").and(page.locator('[data-met="yes"]')),
  notMet: part(page, "checklist-line").and(page.locator('[data-met="no"]')),
});

test.describe("Edition 2.0: offer, signature and checklist", () => {
  test.beforeEach(async ({ request }) => {
    await nothingSet(request);
  });
  test.afterEach(async ({ request }) => {
    await nothingSet(request);
  });

  test("Maria Santos's offer is filled in for her; she accepts and signs; and the console follows, from awaiting her to ready for booking", async ({
    page,
  }) => {
    await openApp(page);
    const reference = await applyInApp(page, "₱150,000", "24 months");
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-status")).toHaveText("Offer ready");
    await expect(inApp(page, "offer-link")).toHaveText("View your offer");

    // The offer screen: everything is there, and there is nothing to type.
    await openOffer(page);
    await expect(inApp(page, "offer-reference")).toHaveText(
      `Application ${reference}`,
    );
    await expect(inApp(page, "offer-borrower")).toHaveText("Maria Santos");
    await expect(inApp(page, "offer-amount")).toHaveText("₱150,000.00");
    await expect(inApp(page, "offer-tenor")).toHaveText("24 months");
    await expect(inApp(page, "offer-rate")).toHaveText("1.20% a month");
    await expect(inApp(page, "offer-instalments")).toHaveText(
      "24 instalments of ₱8,050.00",
    );
    await expect(inApp(page, "offer-total")).toHaveText("₱193,200.00");
    await expect(inApp(page, "offer-account")).toHaveText(
      "Savings account ending 4821",
    );
    await expect(inApp(page, "offer-signature")).toHaveText("Maria Santos");
    await expect(
      inApp(page, "screen").locator("input, textarea, select"),
    ).toHaveCount(0);
    await expect(inApp(page, "accept-button")).toHaveText("Accept and sign");
    await expectNoSidewaysScroll(page);

    // The console, while the offer awaits her.
    await signInAs(page, "marco");
    const application = await openInConsole(page, reference, "bookings");
    await expect(status(page)).toHaveText("Approved automatically");
    await expect(part(page, "offer-state")).toHaveText(
      "Sent to the borrower, awaiting acceptance",
    );
    const terms = part(page, "offer-terms");
    await expect(terms).toContainText("₱150,000.00");
    await expect(terms).toContainText("24 months");
    await expect(terms).toContainText("1.20% a month");
    await expect(part(page, "offer-cost")).toHaveText(
      "₱193,200.00 to repay in 24 instalments of ₱8,050.00",
    );
    await expect(part(page, "offer-account")).toHaveText(
      "Savings account ending 4821",
    );
    await expect(part(page, "document")).toHaveCount(1);
    await expect(part(page, "document-state")).toHaveText("Sent for signature");
    await expect(checklist(page).met).toHaveCount(2);
    await expect(checklist(page).notMet).toHaveCount(2);
    await expect(part(page, "checklist-summary")).toContainText(
      "2 of 4 lines are met",
    );
    await expect(
      page.getByRole("link", { name: "Submit for booking" }),
    ).toHaveCount(0);
    await expectNoSidewaysScroll(page);

    // The supervisor is told what it waits for, and is offered nothing.
    await signInAs(page, "ella");
    await page.goto(application.path);
    await expect(part(page, "offer-waiting")).toContainText(
      "waiting for the borrower to accept the offer and sign the agreement",
    );
    await expect(
      page.getByRole("link", { name: /^(Submit for booking|Check and book)$/ }),
    ).toHaveCount(0);

    // She accepts and signs.
    await openApp(page);
    await openOffer(page);
    await inApp(page, "accept-button").click();
    await expect(inApp(page, "offer-signed")).toContainText("Signed ");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Your signed offer",
    );
    await expect(inApp(page, "accept-button")).toHaveCount(0);
    await expect(
      inApp(page, "toast").filter({ hasText: "Agreement signed" }),
    ).toBeVisible();
    await expectNoSidewaysScroll(page);
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-status")).toHaveText("Signed");
    await expect(inApp(page, "offer-link")).toHaveText("View your signed offer");

    // The console, once she has signed.
    await signInAs(page, "marco");
    await page.goto(application.path);
    await expect(status(page)).toHaveText("Ready for booking");
    await expect(part(page, "offer-state")).toHaveText(
      "Accepted and signed by the borrower",
    );
    await expect(part(page, "offer-agreement")).toContainText(
      /^Signed by Maria Santos on .*, signature SIG-/,
    );
    await expect(part(page, "document-state")).toContainText("Signed on ");
    await expect(part(page, "document")).toContainText(/signature SIG-/);
    await expect(checklist(page).met).toHaveCount(4);
    await expect(part(page, "checklist-summary")).toContainText(
      "All 4 lines are met",
    );
    await expect(
      page.getByRole("link", { name: "Submit for booking", exact: true }),
    ).toBeVisible();
    await expectNoSidewaysScroll(page);

    // And from there it is booked as any loan is: submitted by loan
    // operations, checked by the supervisor.
    await book(page, application);
    await expect(status(page)).toHaveText("Booked");
    await expect(part(page, "loan-account")).toContainText("₱193,200.00");
    await expect(part(page, "instalment-row")).toHaveCount(24);
    await expect(part(page, "disbursement")).toContainText("₱150,000.00");
    await openApp(page);
    await expect(inApp(page, "application-status")).toHaveText("Released");
  });

  test("Joel Reyes: no offer while his application is referred; told without reloading when Rina Aquino approves; and his counter-offer names the last instalment", async ({
    page,
    context,
  }) => {
    await openApp(page, "joel");
    const reference = await applyInApp(page, "₱200,000", "36 months");
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-reference")).toHaveText(reference);
    await expect(inApp(page, "application-status")).toHaveText("Received");
    await expect(inApp(page, "offer-link")).toHaveCount(0);
    // The page is left as it is: whatever it shows next, it was not reloaded.
    await page.evaluate(() => {
      (window as unknown as { leftOpen: boolean }).leftOpen = true;
    });

    // In lending, on another tab: recommended at other terms, and approved.
    const staff = await context.newPage();
    await signInAs(staff, "paolo");
    const application = await openInConsole(staff, reference);
    await expect(status(staff)).toHaveText("Referred for review");
    await recommendAt(staff, application, "120,000", "36");
    await signInAs(staff, "rina");
    await takeAct(staff, application, "Approve", "Confirm and approve");
    await expect(status(staff)).toHaveText("Approved");

    // Within ten seconds the borrower's page says so by itself.
    await expect(
      inApp(page, "toast").filter({ hasText: "Your offer is ready" }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(inApp(page, "application-status")).toHaveText("Offer ready");
    expect(
      await page.evaluate(
        () => (window as unknown as { leftOpen?: boolean }).leftOpen,
      ),
    ).toBe(true);

    await openOffer(page);
    await expect(inApp(page, "offer-borrower")).toHaveText("Joel Reyes");
    await expect(inApp(page, "offer-amount")).toHaveText("₱120,000.00");
    await expect(inApp(page, "offer-tenor")).toHaveText("36 months");
    await expect(inApp(page, "offer-rate")).toHaveText("1.60% a month");
    await expect(inApp(page, "offer-instalments")).toHaveText(
      "35 instalments of ₱5,253.33 and a last one of ₱5,253.45",
    );
    await expect(inApp(page, "offer-total")).toHaveText("₱189,120.00");
    await expect(inApp(page, "offer-account")).toHaveText(
      "Savings account ending 7356",
    );
    await expectNoSidewaysScroll(page);

    // And the console shows the same cost.
    await signInAs(staff, "marco");
    await staff.goto(application.path);
    await expect(part(staff, "offer-cost")).toHaveText(
      "₱189,120.00 to repay in 35 instalments of ₱5,253.33 and a last one of ₱5,253.45",
    );
    await expect(part(staff, "offer-account")).toHaveText(
      "Savings account ending 7356",
    );
  });

  test("the dashboard follows the application from offer ready to signed without being reloaded", async ({
    page,
    request,
  }) => {
    await openApp(page);
    const reference = await applyInApp(page, "₱50,000", "12 months");
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-status")).toHaveText("Offer ready");
    await page.evaluate(() => {
      (window as unknown as { leftOpen: boolean }).leftOpen = true;
    });

    // Signed elsewhere: nothing is pressed on this page.
    const { id } = await borrowersApplication(request, "maria", reference);
    const signed = await request.post(
      `${loanServiceUrl}/customers/CUS-0001/applications/${id}/offer/acceptance`,
    );
    expect(signed.status()).toBe(200);

    await expect(inApp(page, "application-status")).toHaveText("Signed", {
      timeout: 10_000,
    });
    await expect(inApp(page, "application-sentence")).toHaveText(
      "You have signed. The bank is preparing your loan.",
    );
    expect(
      await page.evaluate(
        () => (window as unknown as { leftOpen?: boolean }).leftOpen,
      ),
    ).toBe(true);
  });

  test("signing again after the e-signature service was unavailable signs once", async ({
    page,
    request,
  }) => {
    await openApp(page);
    const reference = await applyInApp(page, "₱150,000", "24 months");
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-status")).toHaveText("Offer ready");

    await setFailure(page, "E-signature service", "outage");
    await inApp(page, "nav-home").click();
    await openOffer(page);
    await inApp(page, "accept-button").click();

    await expect(inApp(page, "problem-title")).toHaveText(
      "The e-signature service is unavailable (503)",
    );
    await expect(inApp(page, "problem")).toContainText("You can try again.");
    // Still the offer, still to be signed.
    await expect(inApp(page, "offer")).toBeVisible();
    await expect(inApp(page, "offer-signed")).toHaveCount(0);
    const before = await borrowersApplication(request, "maria", reference);
    expect(before.borrowerStatus).toBe("OFFER_READY");

    await inApp(page, "accept-button").click();
    await expect(inApp(page, "offer-signed")).toContainText("Signed ");
    await expect(inApp(page, "problem")).toHaveCount(0);

    // One signature for the envelope, at the e-signature service itself.
    const envelope = await request.get(
      `${eSignatureUrl}/envelopes/${before.offer!.agreement.envelopeReference}`,
    );
    expect(envelope.status()).toBe(200);
    expect(await envelope.json()).toMatchObject({
      signed: true,
      signedByReference: "CUS-0001",
      signatureReference: expect.stringMatching(/^SIG-/),
    });
  });

  test("an e-signature outage leaves the application approved with no offer; Marco Bautista prepares it, and the borrower is told", async ({
    page,
    request,
  }) => {
    await openApp(page);
    // Lending meets this failure when it asks for the agreement.
    await failESignatureOnce(request, "OUTAGE");
    const reference = await applyInApp(page, "₱150,000", "24 months");
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-reference")).toHaveText(reference);
    await expect(inApp(page, "application-status")).toHaveText("Received");
    await expect(inApp(page, "offer-link")).toHaveCount(0);

    await signInAs(page, "marco");
    const application = await openInConsole(page, reference, "bookings");
    await expect(status(page)).toHaveText("Approved automatically");
    await expect(part(page, "offer-state")).toHaveText(
      "No offer has been prepared.",
    );
    await expect(part(page, "offer-waiting")).toContainText(
      "e-signature service",
    );
    await expect(part(page, "offer-waiting")).toContainText(
      "The application stays approved, and the offer can be prepared again.",
    );
    await expect(part(page, "no-documents")).toBeVisible();
    await expectNoSidewaysScroll(page);

    await page.getByRole("button", { name: "Prepare the offer" }).click();

    await expect(part(page, "offer-state")).toHaveText(
      "Sent to the borrower, awaiting acceptance",
    );
    await expect(part(page, "offer-cost")).toHaveText(
      "₱193,200.00 to repay in 24 instalments of ₱8,050.00",
    );
    await expect(
      page.getByRole("button", { name: "Prepare the offer" }),
    ).toHaveCount(0);
    // The case history keeps both: that it could not be, and that it was.
    await page.goto(application.path);
    await expect(part(page, "document-state")).toHaveText("Sent for signature");

    await openApp(page);
    await expect(inApp(page, "application-status")).toHaveText("Offer ready");
  });

  test("a press on \"Prepare the offer\" that comes second is explained, and the offer is shown", async ({
    page,
    browser,
    request,
    baseURL,
  }) => {
    await openApp(page);
    await failESignatureOnce(request, "OUTAGE");
    const reference = await applyInApp(page, "₱150,000", "24 months");

    // Marco Bautista has the application open, with the button offered.
    // His page does not hear of what follows: the stream of changes is cut
    // for it, as a lost connection would. A page that does hear shows the
    // offer by itself and no longer has the button to press, which the
    // tests of the live updates show.
    await page.route("**/live", (route) => route.abort());
    await signInAs(page, "marco");
    await openInConsole(page, reference, "bookings");
    await expect(
      page.getByRole("button", { name: "Prepare the offer" }),
    ).toBeVisible();

    // Ella Reyes, at her own desk, prepares it first.
    const desk = await browser.newContext({ baseURL });
    const ellas = await desk.newPage();
    await signInAs(ellas, "ella");
    await openInConsole(ellas, reference, "bookings");
    await ellas.getByRole("button", { name: "Prepare the offer" }).click();
    await expect(part(ellas, "offer-state")).toHaveText(
      "Sent to the borrower, awaiting acceptance",
    );
    await desk.close();

    await page.getByRole("button", { name: "Prepare the offer" }).click();

    await expect(part(page, "offer-notice")).toContainText(
      "the application already has an offer",
    );
    await expect(part(page, "offer-state")).toHaveText(
      "Sent to the borrower, awaiting acceptance",
    );
    await expect(
      page.getByRole("button", { name: "Prepare the offer" }),
    ).toHaveCount(0);
  });
});
