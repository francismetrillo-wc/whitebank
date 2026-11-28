import { expect, test, type Page } from "@playwright/test";
import {
  book,
  type Captured,
  expectNoSidewaysScroll,
  field,
  part,
  signInAs,
  status,
  submitFor,
  takeAct,
} from "./support";

/**
 * F2: a referred loan, recommended on by the loan officer, decided by an
 * approver within an authority limit, and booked.
 *
 * Specs: openspec/specs/referral-review/spec.md (the console requirements)
 * and openspec/specs/booking/spec.md ("Console booked loan and failed
 * booking").
 */

/** As the loan officer: recommends approval at the given terms, with a reason when one is given. */
async function recommend(
  page: Page,
  application: Captured,
  amount: string,
  tenor: string,
  reason?: { code: string; rationale: string },
): Promise<void> {
  await page.goto(application.path);
  await page.getByRole("link", { name: "Recommend" }).click();
  await field(page, "Amount (₱)").fill(amount);
  await field(page, "Tenor (months)").fill(tenor);
  if (reason) {
    await field(page, "Reason").selectOption(reason.code);
    await field(page, "Rationale").fill(reason.rationale);
  }
  await page.getByRole("button", { name: "Send the recommendation" }).click();
}

const VERIFIED = {
  code: "RV-INCOME-VERIFIED",
  rationale: "Six months of payslips show a steady income.",
};

test.describe("Journey: a referred loan, reviewed, approved and booked (Joel Reyes)", () => {
  test("goes from referral to a booked loan whose last instalment takes the remainder", async ({
    page,
  }) => {
    // Referred, with what the reviewer needs to see.
    await signInAs(page, "paolo");
    const application = await submitFor(page, "Joel Reyes", "200,000", "36");
    await expect(status(page)).toHaveText("Referred for review");
    await expect(part(page, "decision-score")).toHaveText("Score 612, grade C");
    await expect(part(page, "decision-reasons")).toContainText("R-THIN-FILE");
    await expect(part(page, "decision-terms")).toContainText("₱100,000.00");
    await expect(part(page, "decision-rule").first()).toBeVisible();

    // Other terms than the system's need a reason: without one, nothing is sent on.
    await recommend(page, application, "120,000", "36");
    await expect(part(page, "form-message")).toContainText(
      "A reason and a rationale are needed",
    );
    await expect(part(page, "reasonCode-error")).toBeVisible();
    await field(page, "Reason").selectOption(VERIFIED.code);
    await field(page, "Rationale").fill(VERIFIED.rationale);
    await page.getByRole("button", { name: "Send the recommendation" }).click();
    await page.waitForURL((url) => url.pathname === application.path);
    await expect(status(page)).toHaveText("Recommended, awaiting approval");
    await expect(part(page, "recommendation-what")).toContainText(
      "₱120,000.00 over 36 months",
    );
    // The officer cannot decide their own recommendation.
    await expect(page.getByRole("link", { name: "Approve" })).toHaveCount(0);

    // An approver whose authority covers it approves.
    await signInAs(page, "rina");
    await page.goto("/approvals");
    await page.getByRole("link", { name: application.reference }).click();
    await expect(part(page, "review-authority")).toHaveText(
      "₱120,000.00 against your authority of ₱1,000,000.00.",
    );
    await takeAct(page, application, "Approve", "Confirm and approve");
    await expect(status(page)).toHaveText("Approved");
    await expect(part(page, "approved-terms")).toHaveText(
      "₱120,000.00 over 36 months at 1.60% a month (grade C)",
    );
    await expect(part(page, "recommendation-ending")).toContainText(
      "Approved by Rina Aquino",
    );

    // Booked: 35 equal instalments and a last one that takes what is left.
    await book(page, application);
    await expect(status(page)).toHaveText("Booked");
    const account = part(page, "loan-account");
    await expect(account).toContainText("₱69,120.00");
    await expect(account).toContainText("₱189,120.00");
    const rows = part(page, "instalment-row");
    await expect(rows).toHaveCount(36);
    await expect(rows.first()).toContainText("₱5,253.33");
    await expect(rows.nth(34)).toContainText("₱5,253.33");
    await expect(rows.last()).toContainText("₱5,253.45");
    await expect(part(page, "last-instalment-note")).toBeVisible();
    await expect(part(page, "disbursement")).toContainText("₱120,000.00");
    await expectNoSidewaysScroll(page);
  });

  test("blocks an approver above their authority, who escalates, and a higher authority approves", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    const application = await submitFor(page, "Rafael Gomez", "500,000", "36");
    await expect(status(page)).toHaveText("Referred for review");
    await expect(part(page, "decision-terms")).toContainText("₱300,000.00");
    // The system's own terms need no reason.
    await recommend(page, application, "300,000", "36");
    await page.waitForURL((url) => url.pathname === application.path);
    await expect(status(page)).toHaveText("Recommended, awaiting approval");

    await signInAs(page, "ben");
    await page.goto(application.path);
    await expect(part(page, "review-blocked")).toHaveText(
      "₱300,000.00 is above your authority of ₱250,000.00. You can escalate it, or return it to the loan officer.",
    );
    await expect(page.getByRole("link", { name: "Approve" })).toHaveCount(0);
    await takeAct(page, application, "Escalate", "Confirm and escalate");
    await expect(status(page)).toHaveText("Escalated to a higher authority");

    await signInAs(page, "rina");
    await takeAct(page, application, "Approve", "Confirm and approve");
    await expect(status(page)).toHaveText("Approved");
    await expect(part(page, "approved-terms")).toHaveText(
      "₱300,000.00 over 36 months at 1.40% a month (grade B)",
    );
    // The recommendation says who passed it up and who decided it.
    const recommendation = part(page, "recommendation");
    await expect(recommendation).toContainText("Escalated by Ben Castro");
    await expect(recommendation).toContainText("Approved by Rina Aquino");
  });

  test("lets an approver decline with a reason and a note, which the history keeps", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    const application = await submitFor(page, "Nico Villareal", "250,000", "24");
    await expect(status(page)).toHaveText("Referred for review");
    await recommend(page, application, "250,000", "24");
    await page.waitForURL((url) => url.pathname === application.path);

    await signInAs(page, "rina");
    await page.goto(application.path);
    await page.getByRole("link", { name: "Decline", exact: true }).click();
    // Without a reason and a note the decline is not sent.
    await page.getByRole("button", { name: "Confirm and decline" }).click();
    await expect(part(page, "reasonCode-error")).toBeVisible();
    await field(page, "Reason").selectOption("RV-AFFORDABILITY");
    await field(page, "Note").fill("Obligations take too much of the income.");
    await page.getByRole("button", { name: "Confirm and decline" }).click();
    await page.waitForURL((url) => url.pathname === application.path);

    await expect(status(page)).toHaveText("Declined");
    await expect(part(page, "recommendation-ending")).toContainText(
      "Declined by Rina Aquino",
    );
    await expect(part(page, "case-history")).toContainText(
      "Obligations take too much of the income.",
    );
  });

  test("lets an approver return a case to the loan officer, who can recommend again", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    const application = await submitFor(page, "Joel Reyes", "200,000", "36");
    await recommend(page, application, "120,000", "36", VERIFIED);
    await page.waitForURL((url) => url.pathname === application.path);

    await signInAs(page, "rina");
    await page.goto(application.path);
    await page.getByRole("link", { name: "Return to the loan officer" }).click();
    await field(page, "Note").fill("Please confirm the employment date.");
    await page.getByRole("button", { name: "Confirm and return" }).click();
    await page.waitForURL((url) => url.pathname === application.path);
    await expect(part(page, "recommendation-ending")).toContainText(
      "Returned to the loan officer by Rina Aquino",
    );

    await signInAs(page, "paolo");
    await page.goto(application.path);
    await expect(status(page)).toHaveText("Referred for review");
    await expect(part(page, "case-history")).toContainText(
      "Please confirm the employment date.",
    );
    await expect(page.getByRole("link", { name: "Recommend" })).toBeVisible();
  });
});
