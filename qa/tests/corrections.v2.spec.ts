import { expect, test } from "@playwright/test";
import { book, corrections, part, signInAs, status } from "./support";
import {
  applyInApp,
  inApp,
  nothingSet,
  openApp,
  openInConsole,
  openOffer,
  recommendTerms,
} from "./support-v2";

/**
 * Faults that QA found on 29 November 2026, corrected: those of the
 * console both editions share, here against the console of edition 2.0,
 * and those of the borrower's page.
 *
 * Specs: openspec/specs/system-editions and
 * simulated-borrower-app.
 */
test.describe("Corrections to the console (edition 2.0)", () => {
  test("an income of zero is refused in plain words at its field, and nothing is saved", async ({
    page,
  }) => {
    await corrections.incomeOfZero(page);
  });

  test("a table wider than the screen says that it scrolls, and the page itself never scrolls sideways", async ({
    page,
  }) => {
    await corrections.tablesSayTheyScroll(page);
  });
});

test.describe("Corrections to the borrower's page", () => {
  test.beforeEach(async ({ request }) => {
    await nothingSet(request);
  });
  test.afterEach(async ({ request }) => {
    await nothingSet(request);
  });

  test("an earlier offer is still within reach: Maria Santos applies twice, opens the first offer from under the second, and signs it", async ({
    page,
  }) => {
    await openApp(page);
    const first = await applyInApp(page, "₱50,000", "12 months");
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-status")).toHaveText("Offer ready");
    // She does not open it, and applies again.
    const second = await applyInApp(page, "₱150,000", "24 months");
    await inApp(page, "back-home").click();

    await expect(inApp(page, "application-reference")).toHaveText(second);
    const waiting = inApp(page, "other-offer").filter({ hasText: first });
    await expect(waiting).toHaveCount(1);
    await expect(waiting).toContainText("₱50,000.00 over 12 months");

    await waiting.getByTestId("other-offer-link").click();
    await expect(inApp(page, "offer-reference")).toHaveText(
      `Application ${first}`,
    );
    await expect(inApp(page, "offer-amount")).toHaveText("₱50,000.00");
    await inApp(page, "accept-button").click();
    await expect(inApp(page, "offer-signed")).toContainText("Signed ");

    // Signed, it no longer waits. The newest still does, on its own card.
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-reference")).toHaveText(second);
    await expect(
      inApp(page, "other-offer").filter({ hasText: first }),
    ).toHaveCount(0);
    await expect(inApp(page, "offer-link")).toHaveText("View your offer");
  });

  test("a counter-offer that was released reads as what was released, with what was asked for beside it", async ({
    page,
    context,
  }) => {
    await openApp(page, "joel");
    const reference = await applyInApp(page, "₱200,000", "36 months");
    await inApp(page, "back-home").click();
    // Before there is an offer: what was asked for, and nothing more.
    await expect(inApp(page, "application-terms")).toHaveText(
      "₱200,000.00 over 36 months",
    );
    await expect(inApp(page, "application-asked")).toHaveCount(0);

    const staff = await context.newPage();
    await signInAs(staff, "paolo");
    const application = await openInConsole(staff, reference);
    await recommendTerms(staff, application, "120,000", "36", {
      code: "RV-INCOME-VERIFIED",
      rationale: "Three months of payslips confirm the income on file.",
    });
    await signInAs(staff, "rina");
    await staff.goto(application.path);
    await staff.getByRole("link", { name: "Approve", exact: true }).click();
    await staff.getByRole("button", { name: "Confirm and approve" }).click();
    await expect(status(staff)).toHaveText("Approved");

    await expect(inApp(page, "application-status")).toHaveText("Offer ready", {
      timeout: 10_000,
    });
    await expect(inApp(page, "application-terms")).toHaveText(
      "₱120,000.00 over 36 months",
    );
    await expect(inApp(page, "application-asked")).toHaveText(
      "You asked for ₱200,000.00 over 36 months.",
    );

    await openOffer(page);
    await inApp(page, "accept-button").click();
    await expect(inApp(page, "offer-signed")).toContainText("Signed ");
    await book(staff, application);
    await expect(status(staff)).toHaveText("Booked");
    // The booked loan's terms are headed as booked.
    await expect(part(staff, "booking")).toContainText("Booked₱120,000.00");
    await expect(part(staff, "booking")).not.toContainText("To be booked");

    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-status")).toHaveText("Released", {
      timeout: 10_000,
    });
    await expect(inApp(page, "application-terms")).toHaveText(
      "₱120,000.00 over 36 months",
    );
    await expect(inApp(page, "application-asked")).toHaveText(
      "You asked for ₱200,000.00 over 36 months.",
    );
    await expect(inApp(page, "loan-amount")).toHaveText("₱120,000.00");
  });
});
