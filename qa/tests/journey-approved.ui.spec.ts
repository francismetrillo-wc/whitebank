import { expect, test } from "@playwright/test";
import {
  book,
  expectNoSidewaysScroll,
  part,
  shown,
  signInAs,
  status,
  submitFor,
  takeAct,
} from "./support";

/**
 * F1: a loan that is approved automatically, from application to booking,
 * as the three people who handle it.
 *
 * Specs: openspec/specs/credit-decision/spec.md ("Console decision"),
 * openspec/specs/booking/spec.md ("Console bookings", "Console booked loan
 * and failed booking").
 */
test.describe("Journey: a loan approved automatically and booked (Maria Santos)", () => {
  test("goes from application to a booked loan, with exact amounts", async ({
    page,
  }) => {
    // The loan officer captures and submits.
    await signInAs(page, "paolo");
    const application = await submitFor(page, "Maria Santos", "150,000", "24");

    await expect(status(page)).toHaveText("Approved automatically");
    await expect(part(page, "decision-score")).toHaveText("Score 742, grade A");
    await expect(part(page, "decision-simulated")).toBeVisible();
    await expect(part(page, "decision-policy")).toContainText("v1");
    // Nothing is left for the officer to decide.
    await expect(page.getByRole("link", { name: "Recommend" })).toHaveCount(0);
    await expectNoSidewaysScroll(page);

    // Loan operations submits it for booking.
    await signInAs(page, "marco");
    await page.goto("/bookings");
    await expect(
      part(page, "booking-row").filter({ hasText: application.reference }),
    ).toContainText("₱150,000.00 over 24 months");
    await takeAct(
      page,
      application,
      "Submit for booking",
      "Confirm and submit for booking",
    );
    await expect(status(page)).toHaveText("Awaiting booking check");
    // Whoever submitted it is not offered the check.
    await expect(
      page.getByRole("link", { name: "Check and book" }),
    ).toHaveCount(0);
    await expect(part(page, "booking-waiting")).toContainText(
      "loan operations supervisor",
    );
    // Nor does the address of the check's page get them there.
    await page.goto(`${application.path}/booking/check`);
    await expect(page).toHaveURL(new RegExp(`${application.path}$`));
    await expect(
      page.getByRole("button", { name: "Confirm, check and book" }),
    ).toHaveCount(0);
    await expect(status(page)).toHaveText("Awaiting booking check");

    // The supervisor checks it, which books the loan.
    await signInAs(page, "ella");
    await takeAct(page, application, "Check and book", "Confirm, check and book");

    await expect(status(page)).toHaveText("Booked");
    const account = part(page, "loan-account");
    await expect(account).toContainText(/LN-\d{6}/);
    await expect(account).toContainText("₱43,200.00");
    await expect(account).toContainText("₱193,200.00");
    await expect(account).toContainText("Simulated");
    await expect(part(page, "instalment-row")).toHaveCount(24);
    for (const row of await part(page, "instalment-row").all()) {
      await expect(row).toContainText("₱8,050.00");
    }
    await expect(part(page, "disbursement")).toContainText("₱150,000.00");
    await expect(part(page, "disbursement")).toContainText("Simulated");
    await expect(part(page, "booking")).toContainText("1 attempt");
    await expectNoSidewaysScroll(page);

    // The loan officer sees the same loan, and the whole history.
    await signInAs(page, "paolo");
    await page.goto(application.path);
    await expect(status(page)).toHaveText("Booked");
    const history = part(page, "case-history");
    for (const who of ["Paolo Tan", "Marco Bautista", "Ella Reyes", "System"]) {
      await expect(history).toContainText(who);
    }
  });

  test("replays a stored decision and is told it matches", async ({ page }) => {
    await signInAs(page, "paolo");
    await submitFor(page, "Maria Santos", "150,000", "24");
    await part(page, "replay-link").click();

    await expect(page).toHaveURL(/replay=/);
    await expect(
      shown(page.getByText("it matches the stored decision")),
    ).toBeVisible();
    await expect(shown(page.getByText("does NOT match"))).toHaveCount(0);
  });

  test("declines Ramon Cruz at once, with the reason, and offers nothing further", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    await submitFor(page, "Ramon Cruz", "50,000", "12");

    await expect(status(page)).toHaveText("Declined");
    await expect(part(page, "decision-reasons")).toContainText("K-SANCTIONS");
    await expect(page.getByRole("link", { name: "Recommend" })).toHaveCount(0);
  });

  test("refuses a second check of a loan already booked, and leaves one loan", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    const application = await submitFor(page, "Maria Santos", "150,000", "24");
    await book(page, application);
    await expect(status(page)).toHaveText("Booked");

    // The check page is no longer offered: its address leads back.
    await page.goto(`${application.path}/booking/check`);
    await expect(page).toHaveURL(new RegExp(`${application.path}$`));
    await expect(part(page, "loan-account")).toHaveCount(1);
    await expect(part(page, "booking")).toContainText("1 attempt");
  });
});
