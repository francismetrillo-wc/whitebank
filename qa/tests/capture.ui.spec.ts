import { expect, test } from "@playwright/test";
import {
  expectNoSidewaysScroll,
  field,
  part,
  saveDraft,
  signInAs,
  status,
} from "./support";

/**
 * Capturing an application, in a real browser with its scripts running.
 *
 * Specs: openspec/specs/loan-applications/spec.md ("Console application
 * list and capture form", "Console draft and submission").
 */
test.describe("Staff console: capturing an application", () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, "paolo");
  });

  test("starts from what is on file for the applicant, and states the product's limits", async ({
    page,
  }) => {
    await page.goto("/applications/new");
    await expect(part(page, "applicant-choice")).toHaveCount(5);
    await part(page, "applicant-choice")
      .filter({ hasText: "Maria Santos" })
      .click();

    await expect(field(page, "Declared monthly income (₱)")).toHaveValue(
      "78,000.00",
    );
    await expect(field(page, "Monthly obligations (₱)")).toHaveValue(
      "12,000.00",
    );
    await expect(page.getByText("Between ₱20,000.00 and ₱500,000.00.")).toBeVisible();
    await expect(page.getByText("6 to 36 months.")).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  test("points out an amount that is not one at its field, and saves nothing", async ({
    page,
  }) => {
    await page.goto("/applications/new");
    await part(page, "applicant-choice")
      .filter({ hasText: "Maria Santos" })
      .click();
    await field(page, "Amount (₱)").fill("a lot");
    await page.getByRole("button", { name: "Save draft" }).click();

    await expect(part(page, "requestedAmount-error")).toContainText(
      "Enter an amount in pesos",
    );
    await expect(page).toHaveURL(/\/applications\/new/);
  });

  test("saves a draft, and shows it unchanged after signing out and in again", async ({
    page,
  }) => {
    const draft = await saveDraft(page, "Maria Santos", "150,000", "24");
    await expect(part(page, "saved-notice")).toBeVisible();

    await signInAs(page, "paolo");
    await page.goto("/applications");
    await page.getByRole("link", { name: draft.reference }).click();

    await expect(status(page)).toHaveText("Draft");
    await expect(field(page, "Amount (₱)")).toHaveValue("150,000.00");
    await expect(field(page, "Tenor (months)")).toHaveValue("24");
    await expect(field(page, "Credit bureau check")).toBeChecked();
    await expect(part(page, "history-entry").first()).toContainText(
      "Paolo Tan",
    );
  });

  test("changes a draft, and records the change in the case history", async ({
    page,
  }) => {
    const draft = await saveDraft(page, "Maria Santos", "150,000", "24");
    await field(page, "Amount (₱)").fill("175,000");
    await page.getByRole("button", { name: "Save changes" }).click();
    // The change is in the history once it has been saved. (The notice
    // that a draft was saved is no sign of it: it is already on the page
    // from the first save, and leaving before this one is done loses it.)
    await expect(part(page, "case-history")).toContainText("₱175,000.00");
    await expect(part(page, "case-history")).toContainText("₱150,000.00");

    await page.goto(draft.path);
    await expect(field(page, "Amount (₱)")).toHaveValue("175,000.00");
  });

  test("refuses an amount above the product's limit, naming the limit, and keeps what was typed", async ({
    page,
  }) => {
    await page.goto("/applications/new");
    await part(page, "applicant-choice")
      .filter({ hasText: "Maria Santos" })
      .click();
    await field(page, "Amount (₱)").fill("500,000.01");
    await field(page, "Tenor (months)").fill("24");
    await page.getByRole("button", { name: "Save draft" }).click();

    await expect(part(page, "requestedAmount-error")).toContainText(
      "500,000.00",
    );
    await expect(field(page, "Amount (₱)")).toHaveValue("500,000.01");
    await expect(page).toHaveURL(/\/applications\/new/);
  });

  test("does not submit an incomplete draft: it lists what is missing, and the draft stays a draft", async ({
    page,
  }) => {
    const draft = await saveDraft(page, "Maria Santos", "150,000", "24", false);
    await page.getByRole("button", { name: "Submit application" }).click();
    await page.waitForURL(/\/submit$/);
    await page.getByRole("button", { name: "Confirm and submit" }).click();

    const refusal = part(page, "submit-refusal");
    await expect(refusal).toContainText(
      "Nothing was submitted. It is still a draft.",
    );
    await expect(refusal).toContainText(
      "Consent to the credit bureau check is required.",
    );
    await page.goto(draft.path);
    await expect(status(page)).toHaveText("Draft");
    await expect(part(page, "decision-card")).toHaveCount(0);
  });
});
