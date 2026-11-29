import { expect, test, type Page } from "@playwright/test";
import {
  book,
  expectNoSidewaysScroll,
  part,
  shown,
  signInAs,
  status,
  takeAct,
} from "./support";
import {
  applyInApp,
  borrowersApplication,
  dayText,
  inApp,
  loanServiceUrl,
  nothingSet,
  openApp,
  openInConsole,
  openOffer,
  pesos,
  profileOf,
  recommendAt,
} from "./support-v2";

/**
 * Edition 2.0, whole: the PRD's two flows from the borrower's screen to the
 * borrower's balance, through every system on the way. A real browser
 * against the Docker Compose stack, with the borrower's page in one tab
 * and the staff console in another.
 *
 * F1: Maria Santos applies in the app, is approved automatically, accepts
 * and signs, the loan is booked by two people, and ₱150,000.00 reaches her
 * savings account. F2: Joel Reyes is referred, recommended at other terms,
 * approved within an authority limit, signs his counter-offer, and
 * ₱120,000.00 reaches his.
 *
 * The balances are compared with what the customer profile service held
 * before, so the tests hold in a system that has been used. In one as
 * first started they are the PRD's own: ₱42,350.75 becomes ₱192,350.75,
 * and ₱8,120.40 becomes ₱128,120.40.
 *
 * Specs: openspec/specs/simulated-borrower-app
 * ("The dashboard", "Notifications") and booking ("Console release to the
 * account", "A retried release credits the account once").
 */

/** Signs the offer on the screen of the borrower's page. */
async function acceptAndSign(page: Page): Promise<void> {
  await openOffer(page);
  await inApp(page, "accept-button").click();
  await expect(inApp(page, "offer-signed")).toContainText("Signed ");
  await inApp(page, "back-home").click();
  await expect(inApp(page, "application-status")).toHaveText("Signed");
}

/** Marks the page, so that a later look can tell it was not reloaded. */
const leaveOpen = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { leftOpen: boolean }).leftOpen = true;
  });
const stillOpen = (page: Page) =>
  page.evaluate(() => (window as unknown as { leftOpen?: boolean }).leftOpen);

test.describe("Edition 2.0: the two flows, from the borrower's screen to the borrower's balance", () => {
  test.beforeEach(async ({ request }) => {
    await nothingSet(request);
  });
  test.afterEach(async ({ request }) => {
    await nothingSet(request);
  });

  test("F1: Maria Santos applies in the app, is approved, signs, is booked by two people, and ₱150,000.00 reaches her savings account", async ({
    page,
    context,
    request,
  }) => {
    const before = (await profileOf(request, "maria")).account.balanceCentavos;

    // 1. She applies, and is offered the loan at once.
    await openApp(page);
    await expect(inApp(page, "account-balance")).toHaveText(pesos(before));
    const reference = await applyInApp(page, "₱150,000", "24 months");
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-status")).toHaveText("Offer ready");

    // 2. She accepts and signs.
    await acceptAndSign(page);
    await leaveOpen(page);

    // 3. In lending, on another tab: loan operations submit the booking,
    //    and the supervisor checks it.
    const staff = await context.newPage();
    await signInAs(staff, "marco");
    const application = await openInConsole(staff, reference, "bookings");
    await expect(status(staff)).toHaveText("Ready for booking");
    await book(staff, application);
    await expect(status(staff)).toHaveText("Booked");
    await expect(part(staff, "disbursement-account")).toHaveText(
      "Released to the savings account ending 4821",
    );
    await expect(part(staff, "disbursement")).toContainText("Simulated");
    await expect(part(staff, "disbursement")).toContainText("₱150,000.00");
    await expect(part(staff, "instalment-row")).toHaveCount(24);
    // The case history says where the funds went.
    await expect(
      shown(staff.getByText(/to the account ending 4821\./)).first(),
    ).toBeVisible();
    await expectNoSidewaysScroll(staff);

    // 4. Her page says so by itself, within ten seconds, without reloading.
    await expect(
      inApp(page, "toast").filter({
        hasText: "₱150,000.00 was released to your account ending 4821",
      }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(inApp(page, "application-status")).toHaveText("Released");
    expect(await stillOpen(page)).toBe(true);

    // 5. The money is in her account, once, and the loan is hers to see.
    await expect(inApp(page, "account-balance")).toHaveText(
      pesos(before + 15_000_000),
    );
    const latest = inApp(page, "transaction").first();
    await expect(latest).toContainText("Loan proceeds");
    await expect(latest).toContainText("+₱150,000.00");
    const told = await borrowersApplication(request, "maria", reference);
    await expect(inApp(page, "loan-account")).toHaveText(/^LN-\d{6}$/);
    await expect(inApp(page, "loan-account")).toHaveText(
      told.loan!.accountReference,
    );
    await expect(inApp(page, "loan-amount")).toHaveText("₱150,000.00");
    await expect(inApp(page, "loan-instalments")).toHaveText(
      "24 instalments of ₱8,050.00",
    );
    await expect(inApp(page, "loan-total")).toHaveText("₱193,200.00");
    // One month after the day it was booked, as the core's schedule has it.
    await expect(inApp(page, "loan-first-due")).toHaveText(
      dayText(told.loan!.firstDueDate),
    );
    await expectNoSidewaysScroll(page);
    const after = await profileOf(request, "maria");
    expect(after.account.balanceCentavos).toBe(before + 15_000_000);

    // 6. Four notifications for this loan, newest first, and none unseen
    //    once the list has been opened.
    await inApp(page, "bell").click();
    const hers = inApp(page, "notification").filter({ hasText: reference });
    await expect(hers).toHaveCount(4);
    await expect(hers.nth(0)).toContainText(
      "₱150,000.00 was released to your account ending 4821",
    );
    await expect(hers.nth(1)).toContainText("Agreement signed");
    await expect(hers.nth(2)).toContainText("Your offer is ready");
    await expect(hers.nth(3)).toContainText("Application received");
    await expect(inApp(page, "unseen-count")).toBeHidden();
    await expectNoSidewaysScroll(page);
  });

  test("F2: Joel Reyes is referred, recommended at ₱120,000 over 36 months, approved by Rina Aquino, signs his counter-offer, and ₱120,000.00 reaches his account", async ({
    page,
    context,
    request,
  }) => {
    const before = (await profileOf(request, "joel")).account.balanceCentavos;

    // 1. He applies for ₱200,000 over 36 months, and waits.
    await openApp(page, "joel");
    const reference = await applyInApp(page, "₱200,000", "36 months");
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-status")).toHaveText("Received");
    await leaveOpen(page);

    // 2. In lending: referred, recommended by the loan officer at other
    //    terms, and approved by an approver whose authority covers them.
    const staff = await context.newPage();
    await signInAs(staff, "paolo");
    const application = await openInConsole(staff, reference);
    await expect(status(staff)).toHaveText("Referred for review");
    await expect(part(staff, "decision-reasons")).toContainText("R-THIN-FILE");
    await recommendAt(staff, application, "120,000", "36");
    await expect(status(staff)).toHaveText("Recommended, awaiting approval");
    await signInAs(staff, "rina");
    await takeAct(staff, application, "Approve", "Confirm and approve");
    await expect(status(staff)).toHaveText("Approved");

    // 3. His page tells him, and he signs the counter-offer.
    await expect(
      inApp(page, "toast").filter({ hasText: "Your offer is ready" }),
    ).toBeVisible({ timeout: 10_000 });
    expect(await stillOpen(page)).toBe(true);
    await openOffer(page);
    await expect(inApp(page, "offer-amount")).toHaveText("₱120,000.00");
    await expect(inApp(page, "offer-instalments")).toHaveText(
      "35 instalments of ₱5,253.33 and a last one of ₱5,253.45",
    );
    await inApp(page, "accept-button").click();
    await expect(inApp(page, "offer-signed")).toContainText("Signed ");
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-status")).toHaveText("Signed");

    // 4. Booked by Marco Bautista and Ella Reyes.
    await book(staff, application);
    await expect(status(staff)).toHaveText("Booked");
    await expect(part(staff, "disbursement-account")).toHaveText(
      "Released to the savings account ending 7356",
    );
    const rows = part(staff, "instalment-row");
    await expect(rows).toHaveCount(36);
    await expect(rows.first()).toContainText("₱5,253.33");
    await expect(rows.last()).toContainText("₱5,253.45");

    // 5. ₱120,000.00 is in his account, and the loan is his to see.
    await expect(
      inApp(page, "toast").filter({
        hasText: "₱120,000.00 was released to your account ending 7356",
      }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(inApp(page, "application-status")).toHaveText("Released");
    await expect(inApp(page, "account-balance")).toHaveText(
      pesos(before + 12_000_000),
    );
    await expect(inApp(page, "transaction").first()).toContainText(
      "+₱120,000.00",
    );
    await expect(inApp(page, "loan-amount")).toHaveText("₱120,000.00");
    await expect(inApp(page, "loan-instalments")).toHaveText(
      "35 instalments of ₱5,253.33 and a last one of ₱5,253.45",
    );
    await expect(inApp(page, "loan-total")).toHaveText("₱189,120.00");
    expect((await profileOf(request, "joel")).account.balanceCentavos).toBe(
      before + 12_000_000,
    );
    await expectNoSidewaysScroll(page);
  });

  test("an application that was not approved reads \"Not approved\" in the app, with no reason, score or code", async ({
    page,
  }) => {
    await openApp(page, "ramon");
    const reference = await applyInApp(page, "₱50,000", "12 months");
    await inApp(page, "back-home").click();

    await expect(inApp(page, "application-reference")).toHaveText(reference);
    await expect(inApp(page, "application-status")).toHaveText("Not approved");
    await expect(inApp(page, "application-sentence")).toHaveText(
      "We are not able to offer you this loan.",
    );
    await expect(inApp(page, "offer-link")).toHaveCount(0);
    await expect(inApp(page, "screen")).not.toContainText(
      /sanction|watchlist|score|grade|K-[A-Z]|R-[A-Z]|reason|decline/i,
    );

    // Staff see why; the borrower's page does not.
    await signInAs(page, "paolo");
    await openInConsole(page, reference);
    await expect(status(page)).toHaveText("Declined");
    await expect(part(page, "decision-reasons")).toContainText("K-SANCTIONS");
  });

  test("a credit whose answer was lost: the booking fails, the retry books it, and the account is credited once", async ({
    page,
    request,
  }) => {
    const before = await profileOf(request, "maria");

    await openApp(page);
    const reference = await applyInApp(page, "₱150,000", "24 months");
    await inApp(page, "back-home").click();
    await acceptAndSign(page);

    await signInAs(page, "marco");
    const application = await openInConsole(page, reference, "bookings");
    await takeAct(
      page,
      application,
      "Submit for booking",
      "Confirm and submit for booking",
    );
    await expect(status(page)).toHaveText("Awaiting booking check");

    // The customer profile service will credit the account and not say so.
    const set = await request.put(
      `${loanServiceUrl}/simulation/customer-profile`,
      { data: { nextCall: "TIMEOUT" } },
    );
    expect(set.status()).toBe(200);
    // Another borrower's page is open somewhere and refreshes itself, as
    // pages do. A screen that refreshes is not the step the failure was
    // set for, and does not take it.
    for (let read = 0; read < 3; read += 1) {
      const dashboard = await request.get(
        `${loanServiceUrl}/customers/CUS-0002/dashboard`,
      );
      expect(dashboard.status()).toBe(200);
    }
    await signInAs(page, "ella");
    await takeAct(page, application, "Check and book", "Confirm, check and book");

    await expect(status(page)).toHaveText("Booking failed");
    await expect(part(page, "booking-failure-what")).toContainText(
      "The disbursement service did not answer.",
    );
    await expect(part(page, "loan-account")).toHaveCount(0);
    // The money did reach the account: it is the answer that was lost.
    const afterFailure = await profileOf(request, "maria");
    expect(afterFailure.account.balanceCentavos).toBe(
      before.account.balanceCentavos + 15_000_000,
    );

    // The same request again, with the same key.
    await signInAs(page, "marco");
    await takeAct(page, application, "Retry", "Confirm and retry");
    await expect(status(page)).toHaveText("Booked");
    await expect(part(page, "disbursement-account")).toHaveText(
      "Released to the savings account ending 4821",
    );

    // Credited once: the balance did not move again, and the newest
    // transaction is the one the failed attempt made.
    const afterRetry = await profileOf(request, "maria");
    expect(afterRetry.account.balanceCentavos).toBe(
      before.account.balanceCentavos + 15_000_000,
    );
    expect(afterRetry.account.transactions[0]).toEqual(
      afterFailure.account.transactions[0],
    );
    expect(afterRetry.account.transactions[0]).toMatchObject({
      description: "Loan proceeds",
      amountCentavos: 15_000_000,
    });
    if (before.account.transactions[0]) {
      expect(afterRetry.account.transactions[1]).toEqual(
        before.account.transactions[0],
      );
    }

    await openApp(page);
    await expect(inApp(page, "application-status")).toHaveText("Released");
    await expect(inApp(page, "account-balance")).toHaveText(
      pesos(before.account.balanceCentavos + 15_000_000),
    );
  });
});
