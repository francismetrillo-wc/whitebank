import { expect, test, type Page } from "@playwright/test";
import {
  expectNoSidewaysScroll,
  part,
  signInAs,
  status,
} from "./support";
import {
  applyInApp,
  failOutsideOnce,
  inApp,
  nothingSet,
  openApp,
  openInConsole,
  recommendTerms,
  setFailure,
} from "./support-v2";

/**
 * Edition 2.0: the PRD's F2 with its bank statements. A loan officer asks
 * a referred applicant for them (step 03), the borrower gives them in the
 * app (04), the customer profile service's analysis is recorded by itself
 * (05), and the officer sees it where he recommends (06). A real browser
 * against the Docker Compose stack, on a wide screen and at phone size.
 *
 * Spec: openspec/specs/statement-request and simulated-borrower-app
 * ("Giving bank statements").
 */
const VERIFIED = {
  code: "RV-INCOME-VERIFIED",
  rationale: "Three months of statements bear out the income declared.",
};
const leaveOpen = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { leftOpen: boolean }).leftOpen = true;
  });
const stillOpen = (page: Page) =>
  page.evaluate(() => (window as unknown as { leftOpen?: boolean }).leftOpen);
const currentStage = (page: Page) =>
  part(page, "stages")
    .locator('[aria-current="step"]')
    .getByTestId("stage-name");

/** As the loan officer on an application's page: asks for statements and confirms. */
async function askForStatements(page: Page, reference: string): Promise<void> {
  await page.getByRole("link", { name: "Request bank statements" }).click();
  await page.waitForURL(/\/statements\/request$/);
  // The page names the application and says what asking does; nothing has
  // happened yet.
  await expect(
    page.getByRole("heading", { name: new RegExp(reference) }),
  ).toBeVisible();
  await expect(part(page, "act-consequence")).toContainText(
    "for the last three months of bank statements",
  );
  await page
    .getByRole("button", { name: "Confirm and request statements" })
    .click();
  await page.waitForURL(/\/applications\/[0-9a-f-]{36}$/);
}

/** As the borrower on the dashboard: opens the request and gives the statements. */
async function giveStatements(page: Page, reference: string): Promise<void> {
  await expect(inApp(page, "statements-needed-text")).toContainText(reference);
  await inApp(page, "statements-link").click();
  await expect(inApp(page, "statements-reference")).toContainText(reference);
  await inApp(page, "upload-statements").click();
}

test.describe("Edition 2.0: bank statements for a referred application (F2, steps 03 to 05)", () => {
  test.beforeEach(async ({ request }) => {
    await nothingSet(request);
  });
  test.afterEach(async ({ request }) => {
    await nothingSet(request);
  });

  /** Scenario: F2 with its statements, in a browser. */
  test("Paolo Tan asks Joel Reyes for statements, Joel gives them in the app, the analysis arrives by itself, and Paolo recommends on it", async ({
    page,
    context,
  }) => {
    // Joel Reyes applies, and is referred for a thin credit file.
    await openApp(page, "joel");
    const reference = await applyInApp(page, "₱200,000", "36 months");
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-status")).toHaveText("Received");

    // 02. Paolo Tan finds the case in his work queue and reads it.
    const staff = await context.newPage();
    await signInAs(staff, "paolo");
    await staff.goto("/applications?view=queue");
    await expect(
      part(staff, "application-row").filter({ hasText: reference }),
    ).toBeVisible();
    const application = await openInConsole(staff, reference);
    await expect(status(staff)).toHaveText("Referred for review");
    await expect(part(staff, "decision-score")).toContainText("612");
    await expect(part(staff, "no-statements")).toHaveText(
      "No bank statements have been asked for.",
    );

    // 03. He asks for bank statements, and confirms.
    await askForStatements(staff, reference);
    await expect(status(staff)).toHaveText("Bank statements requested");
    await expect(currentStage(staff)).toHaveText("Review");
    await expect(part(staff, "statements-asked")).toContainText(
      "Paolo Tan asked for the last 3 months of bank statements",
    );
    await expect(part(staff, "statements-state")).toContainText(
      "Waiting for the borrower to give them in the app.",
    );
    // The case waits for its borrower: nothing for staff to do on it.
    await expect(staff.getByRole("link", { name: "Recommend" })).toHaveCount(0);
    await expect(
      staff.getByRole("link", { name: "Request bank statements" }),
    ).toHaveCount(0);
    await expectNoSidewaysScroll(staff);
    // It has left his work queue, and is still on the list of all.
    await staff.goto("/applications?view=queue");
    await expect(
      staff.getByRole("heading", { name: "Work queue" }),
    ).toBeVisible();
    await expect(
      part(staff, "application-row").filter({ hasText: reference }),
    ).toHaveCount(0);
    await staff.goto("/applications");
    await expect(
      part(staff, "application-row").filter({ hasText: reference }),
    ).toContainText("Bank statements requested");
    // He leaves the application open and does not touch it again.
    await staff.goto(application.path);
    await expect(status(staff)).toHaveText("Bank statements requested");
    await leaveOpen(staff);

    // 04. Joel Reyes's page asks for them by itself; he gives them.
    await expect(inApp(page, "application-status")).toHaveText(
      "Bank statements needed",
      { timeout: 10_000 },
    );
    await expect(inApp(page, "statements-needed-text")).toHaveText(
      `WhiteBank needs the last 3 months of bank statements for ${reference}.`,
    );
    await inApp(page, "statements-link").click();
    await expect(inApp(page, "statements-account")).toContainText(
      "savings account ending 7356",
    );
    await expect(inApp(page, "statements-note")).toHaveText(
      "This page stands in for the upload. The statements are read from the bank's own records of that account. No file is uploaded or kept.",
    );
    await expectNoSidewaysScroll(page);
    await inApp(page, "upload-statements").click();
    await expect(inApp(page, "statements-done")).toContainText(
      "Statements received",
    );
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-status")).toHaveText("Received");
    await expect(inApp(page, "statements-received")).toContainText(
      "Bank statements received",
    );
    // Nothing of the analysis is told to him.
    await expect(page.getByText(/confirmed|54,800/i)).toHaveCount(0);
    await inApp(page, "bell").click();
    const his = inApp(page, "notification").filter({ hasText: reference });
    await expect(his.filter({ hasText: "Statements received" })).toHaveCount(1);
    await expect(
      his.filter({ hasText: "Bank statements needed" }),
    ).toHaveCount(1);
    await expectNoSidewaysScroll(page);

    // 05. The analysis is on Paolo Tan's page, and he pressed nothing.
    await expect(status(staff)).toHaveText("Referred for review", {
      timeout: 10_000,
    });
    expect(await stillOpen(staff)).toBe(true);
    await expect(part(staff, "statements-state")).toContainText(
      "Received from the borrower",
    );
    const analysis = part(staff, "statement-analysis");
    await expect(analysis.getByTestId("analysis-result")).toHaveText(
      "Income confirmed",
    );
    await expect(analysis.getByTestId("analysis-simulated")).toHaveText(
      "Simulated",
    );
    await expect(analysis.getByTestId("analysis-months")).toContainText(
      "3 of 3",
    );
    await expect(analysis.getByTestId("analysis-average")).toContainText(
      "₱54,800.00",
    );
    await expect(analysis.getByTestId("analysis-declared")).toContainText(
      "₱56,000.00",
    );
    await expect(analysis.getByTestId("analysis-account")).toContainText(
      "ending 7356",
    );
    const history = part(staff, "history-entry");
    await expect(
      history.filter({ hasText: "gave the last 3 months of bank statements" }),
    ).toContainText("Borrower's app, not staff");
    await expect(
      history.filter({ hasText: "Statement analysis by" }),
    ).toContainText("Income confirmed");
    // Statements are asked for once.
    await expect(
      staff.getByRole("link", { name: "Request bank statements" }),
    ).toHaveCount(0);
    await expectNoSidewaysScroll(staff);

    // 06. The same analysis is where he recommends, and he recommends on it.
    await staff.getByRole("link", { name: "Recommend" }).click();
    const shown = part(staff, "recommend-statements");
    await expect(shown.getByTestId("analysis-result")).toHaveText(
      "Income confirmed",
    );
    await expect(shown.getByTestId("analysis-average")).toContainText(
      "₱54,800.00",
    );
    await expect(shown.getByTestId("analysis-declared")).toContainText(
      "₱56,000.00",
    );
    await expect(shown.getByTestId("analysis-simulated")).toBeVisible();
    await expectNoSidewaysScroll(staff);
    await recommendTerms(staff, application, "120,000", "36", VERIFIED);
    await expect(status(staff)).toHaveText("Recommended, awaiting approval");
    await expect(part(staff, "recommendation-what")).toContainText(
      "₱120,000.00 over 36 months",
    );
    // What the recommendation rests on stays with the case.
    await expect(
      part(staff, "statement-analysis").getByTestId("analysis-result"),
    ).toHaveText("Income confirmed");
  });

  /** Scenarios: The service is down when the statements arrive; Paolo Tan runs it again. */
  test("the customer profile service is down when the statements arrive: they are received, the analysis is not available, and Paolo Tan runs it again", async ({
    page,
    context,
    request,
  }) => {
    await openApp(page, "joel");
    const reference = await applyInApp(page, "₱200,000", "36 months");
    await inApp(page, "back-home").click();

    const staff = await context.newPage();
    await signInAs(staff, "paolo");
    const application = await openInConsole(staff, reference);
    await askForStatements(staff, reference);
    await expect(status(staff)).toHaveText("Bank statements requested");

    // Joel Reyes's page shows the request. Only then is the service set
    // not to answer the next step it is asked for: the page stops
    // refreshing itself while a failure is set, and says so.
    await expect(inApp(page, "application-status")).toHaveText(
      "Bank statements needed",
      { timeout: 10_000 },
    );
    await failOutsideOnce(request, "customer-profile", "OUTAGE");
    await giveStatements(page, reference);
    // The borrower's part is done all the same.
    await expect(inApp(page, "statements-done")).toContainText(
      "Statements received",
    );

    await staff.goto(application.path);
    await expect(status(staff)).toHaveText("Referred for review");
    const analysis = part(staff, "statement-analysis");
    await expect(analysis.getByTestId("analysis-result")).toHaveText(
      "Analysis not available",
    );
    await expect(analysis.getByTestId("analysis-explanation")).toContainText(
      "The analysis can be run again.",
    );
    await expect(analysis.getByTestId("analysis-average")).toHaveCount(0);
    await expect(
      part(staff, "history-entry").filter({
        hasText: "the bank statements were not analysed",
      }),
    ).toHaveCount(1);

    // He runs it again; the service answers now.
    await staff.getByRole("button", { name: "Run the analysis again" }).click();
    await expect(
      part(staff, "statement-analysis").getByTestId("analysis-result"),
    ).toHaveText("Income confirmed");
    await expect(part(staff, "statement-notice")).toHaveCount(0);
    await expect(
      part(staff, "statement-analysis").getByTestId("analysis-average"),
    ).toContainText("₱54,800.00");
    await expect(
      staff.getByRole("button", { name: "Run the analysis again" }),
    ).toHaveCount(0);
    await expectNoSidewaysScroll(staff);
  });

  /** Scenario: The loan service gives no answer (simulated-borrower-app). */
  test("the loan service gives Joel Reyes no answer: his page learns the statements were received, and lending has them once", async ({
    page,
    context,
  }) => {
    await openApp(page, "joel");
    const reference = await applyInApp(page, "₱200,000", "36 months");

    const staff = await context.newPage();
    await signInAs(staff, "paolo");
    const application = await openInConsole(staff, reference);
    await askForStatements(staff, reference);

    // The request is on his page. Then the app's own backend is set to do
    // the work and lose the answer.
    await inApp(page, "nav-home").click();
    await expect(inApp(page, "application-status")).toHaveText(
      "Bank statements needed",
      { timeout: 10_000 },
    );
    await setFailure(page, "Loan service", "timeout");
    await inApp(page, "nav-home").click();
    await inApp(page, "statements-link").click();
    await expect(inApp(page, "statements-reference")).toContainText(reference);

    // He presses once. The loan service tells lending and never answers
    // him. The failure is used up by that press, so his page reads his
    // dashboard again as it does every few seconds, and finds that lending
    // has the statements: it says so, and asks nothing more of him.
    await inApp(page, "upload-statements").click();
    await expect(inApp(page, "statements-done")).toContainText(
      "Statements received",
      { timeout: 40_000 },
    );
    await expect(inApp(page, "upload-statements")).toHaveCount(0);
    await expect(inApp(page, "problem")).toHaveCount(0);
    await expectNoSidewaysScroll(page);

    // Lending received them once, and analysed them once.
    await staff.goto(application.path);
    await expect(status(staff)).toHaveText("Referred for review");
    const history = part(staff, "history-entry");
    await expect(
      history.filter({ hasText: "gave the last 3 months of bank statements" }),
    ).toHaveCount(1);
    await expect(
      history.filter({ hasText: "Statement analysis by" }),
    ).toHaveCount(1);
    await expect(
      part(staff, "statement-analysis").getByTestId("analysis-result"),
    ).toHaveText("Income confirmed");
  });

  /** Scenario: Only a loan officer may ask (in the console: it is not offered). */
  test("the page where statements are asked for is not for an approver, nor for an application that cannot be asked", async ({
    page,
    context,
  }) => {
    await openApp(page, "joel");
    const reference = await applyInApp(page, "₱200,000", "36 months");

    const staff = await context.newPage();
    await signInAs(staff, "paolo");
    const application = await openInConsole(staff, reference);
    await askForStatements(staff, reference);

    // Asked once: the page for asking leads back to the application.
    await staff.goto(`${application.path}/statements/request`);
    await staff.waitForURL((url) => url.pathname === application.path);
    await expect(status(staff)).toHaveText("Bank statements requested");

    // An approver cannot see a case that has no recommendation.
    await signInAs(staff, "rina");
    await staff.goto(`${application.path}/statements/request`);
    await expect(part(staff, "not-found-notice")).toBeVisible();
    await expect(
      staff.getByRole("button", { name: "Confirm and request statements" }),
    ).toHaveCount(0);
  });
});
