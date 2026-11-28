import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { field, part, signInAs, status, submitDraft } from "./support";
import { nothingSet } from "./support-v2";

/**
 * Edition 2.0: the decision under policy version 2, in the staff console of
 * the second system, with the real fraud check and customer profile
 * service behind it.
 *
 * Specs: openspec/changes/add-borrower-journey/specs/credit-decision, and
 * standalone-simulated-services ("The fraud check is set from the command
 * line").
 */
const fraudCheckUrl = process.env.QA_FRAUD_CHECK_URL ?? "http://localhost:4005";

/** Saves a draft for Maria Santos with a declared income, as Paolo Tan. */
async function draftForMaria(
  page: import("@playwright/test").Page,
  declaredIncome?: string,
): Promise<void> {
  await signInAs(page, "paolo");
  await page.goto("/applications/new");
  await part(page, "applicant-choice").filter({ hasText: "Maria Santos" }).click();
  await page.waitForURL(/applicantId=/);
  await field(page, "Amount (₱)").fill("150,000");
  await field(page, "Tenor (months)").fill("24");
  if (declaredIncome) {
    await field(page, "Declared monthly income (₱)").fill(declaredIncome);
  }
  await field(page, "Credit bureau check").check();
  await field(page, /^Data processing/).check();
  await field(page, "Terms and conditions").check();
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForURL(/\/applications\/[0-9a-f-]{36}/);
  await expect(status(page)).toHaveText("Draft");
}

test.describe("Edition 2.0: the decision under policy version 2", () => {
  test.beforeEach(async ({ request }) => {
    await nothingSet(request);
    await request.put(`${fraudCheckUrl}/control`, { data: { nextCall: "OK" } });
  });
  test.afterEach(async ({ request }) => {
    await request.put(`${fraudCheckUrl}/control`, { data: { nextCall: "OK" } });
  });

  test("Maria Santos is approved under policy v2, with the fraud flag and the income mismatch among the rules", async ({
    page,
  }) => {
    await draftForMaria(page);
    await submitDraft(page);

    await expect(status(page)).toHaveText("Approved automatically");
    await expect(part(page, "decision-policy")).toHaveText("Policy v2");
    await expect(part(page, "decision-score")).toHaveText("Score 742, grade A");
    const rules = part(page, "decision-rules");
    await expect(
      rules.getByTestId("decision-rule").filter({ hasText: "No flag from the fraud check" }),
    ).toContainText("Not triggered");
    await expect(
      rules
        .getByTestId("decision-rule")
        .filter({ hasText: "Declared income at most 10% above the income on file" }),
    ).toContainText("₱78,000.00 declared against ₱78,000.00 on file");
  });

  test("a declared income of ₱85,800.01, one centavo more than 10% above the income on file, refers the application", async ({
    page,
  }) => {
    await draftForMaria(page, "85,800.01");
    await submitDraft(page);

    await expect(status(page)).toHaveText("Referred for review");
    await expect(part(page, "decision-policy")).toHaveText("Policy v2");
    const reasons = part(page, "decision-reasons");
    await expect(reasons).toContainText("R-INCOME-MISMATCH");
    await expect(reasons).toContainText(
      "Declared income is more than 10% above the income on file.",
    );
    const rule = part(page, "decision-rules")
      .getByTestId("decision-rule")
      .filter({ hasText: "Declared income at most 10% above the income on file" });
    await expect(rule).toContainText("Triggered");
    await expect(rule).toContainText(
      "₱85,800.01 declared against ₱78,000.00 on file",
    );
  });

  test("exactly 10% above, ₱85,800.00, is approved", async ({ page }) => {
    await draftForMaria(page, "85,800.00");
    await submitDraft(page);

    await expect(status(page)).toHaveText("Approved automatically");
  });

  test("the fraud check is set to fail from the command line, by the README's own command: the application is referred, and decided once the decision is run again", async ({
    page,
  }) => {
    // The command as the README gives it, run as a reader would run it.
    const readme = readFileSync(
      path.join(__dirname, "..", "..", "README.md"),
      "utf8",
    );
    const command = /^curl -X PUT http:\/\/localhost:4005\/control .*$/m.exec(
      readme,
    )?.[0];
    expect(command, "the README gives the command").toBeTruthy();
    expect(command).toContain('"nextCall":"OUTAGE"');
    const answer = execSync(
      command!.replace("http://localhost:4005", fraudCheckUrl),
      { encoding: "utf8" },
    );
    expect(JSON.parse(answer)).toMatchObject({ nextCall: "OUTAGE" });

    await draftForMaria(page);
    await submitDraft(page);

    await expect(status(page)).toHaveText("Referred for review");
    const reasons = part(page, "decision-reasons");
    await expect(reasons).toContainText("R-FRAUD-UNAVAILABLE");
    await expect(reasons).toContainText("The fraud check did not answer.");
    await expect(part(page, "decision-score")).toHaveText(
      "No score was calculated.",
    );

    // The outage was for one call. The decision is run again, and decides.
    await page.getByRole("button", { name: "Run the decision again" }).click();
    await expect(status(page)).toHaveText("Approved automatically");
    await expect(part(page, "decision-score")).toHaveText("Score 742, grade A");
  });
});
