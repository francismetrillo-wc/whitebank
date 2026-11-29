import { expect, type Locator, type Page } from "@playwright/test";

/** Where the system under test lives. Defaults match docker-compose.yml. */
export const apiUrl = process.env.QA_API_URL ?? "http://localhost:3001";

/** The environment name the system is expected to report. */
export const expectedEnvironment = process.env.QA_EXPECTED_ENV ?? "local";

/** The demo password of the local run (docker-compose.yml). */
export const password = process.env.QA_DEMO_PASSWORD ?? "whitebank-demo";

/** The seeded staff, by the first name the specs use. */
export const STAFF = {
  paolo: { username: "paolo.tan", name: "Paolo Tan", role: "Loan officer" },
  rina: { username: "rina.aquino", name: "Rina Aquino", role: "Approver" },
  ben: { username: "ben.castro", name: "Ben Castro", role: "Approver" },
  marco: {
    username: "marco.bautista",
    name: "Marco Bautista",
    role: "Loan operations",
  },
  ella: {
    username: "ella.reyes",
    name: "Ella Reyes",
    role: "Loan operations supervisor",
  },
} as const;
export type Who = keyof typeof STAFF;

/**
 * Only what is on the screen. The console keeps the page a user came from
 * in the document, hidden, so a plain lookup can find the same control
 * twice. Lookups by role already ignore what is hidden; the others go
 * through this.
 */
export const shown = (locator: Locator): Locator =>
  locator.filter({ visible: true });

/** An element of the page by its test id, as shown. */
export const part = (page: Page, testId: string): Locator =>
  shown(page.getByTestId(testId));

/** A field of the form on the screen, by its label. */
export const field = (page: Page, label: string | RegExp): Locator =>
  shown(page.getByLabel(label));

/**
 * Signs a seeded user in, signing out whoever was signed in before. It
 * starts from a fresh load of the sign-in page, as a person opening the
 * console does.
 */
export async function signInAs(page: Page, who: Who): Promise<void> {
  const out = page.getByRole("button", { name: "Sign out" });
  if (await out.isVisible().catch(() => false)) {
    await out.click();
    await page.waitForURL(/\/sign-in/);
  }
  await page.goto("/sign-in");
  await field(page, "Username").fill(STAFF[who].username);
  await field(page, "Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(part(page, "current-user-name")).toHaveText(STAFF[who].name);
}

/** The status of the application on the screen, in the console's words. */
export const status = (page: Page): Locator =>
  part(page, "application-status").first();

/** The page never scrolls sideways, at whatever width it is shown. */
export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, "the page is wider than the screen").toBeLessThanOrEqual(0);
}

export interface Captured {
  /** The address of the application's page. */
  path: string;
  /** Its reference, for example APP-000012. */
  reference: string;
}

/**
 * As the loan officer on the screen: starts an application for a seeded
 * applicant, fills it in and saves the draft. The income and obligations
 * on file are left as they are filled in.
 */
export async function saveDraft(
  page: Page,
  applicant: string,
  amount: string,
  tenor: string,
  consents = true,
): Promise<Captured> {
  await page.goto("/applications/new");
  await part(page, "applicant-choice").filter({ hasText: applicant }).click();
  await page.waitForURL(/applicantId=/);
  await field(page, "Amount (₱)").fill(amount);
  await field(page, "Tenor (months)").fill(tenor);
  if (consents) {
    await field(page, "Credit bureau check").check();
    await field(page, /^Data processing/).check();
    await field(page, "Terms and conditions").check();
  }
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForURL(/\/applications\/[0-9a-f-]{36}/);
  await expect(status(page)).toHaveText("Draft");
  const reference = await part(page, "application-reference").innerText();
  return { path: new URL(page.url()).pathname, reference };
}

/** Submits the draft on the screen: the button, then the confirmation. */
export async function submitDraft(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Submit application" }).click();
  await page.waitForURL(/\/submit$/);
  await page.getByRole("button", { name: "Confirm and submit" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/submit"));
}

/** Captures and submits an application, and returns where it is. */
export async function submitFor(
  page: Page,
  applicant: string,
  amount: string,
  tenor: string,
): Promise<Captured> {
  const captured = await saveDraft(page, applicant, amount, tenor);
  await submitDraft(page);
  return captured;
}

/**
 * Takes an act that the application's page offers as a link to a page of
 * its own, and confirms it there: approve, escalate, submit for booking,
 * check and book, retry.
 */
export async function takeAct(
  page: Page,
  application: Captured,
  link: string,
  confirm: string,
): Promise<void> {
  await page.goto(application.path);
  await page.getByRole("link", { name: link, exact: true }).click();
  // The page for an act names the application and says what the act does,
  // and nothing has happened yet.
  await expect(
    page.getByRole("heading", { name: new RegExp(application.reference) }),
  ).toBeVisible();
  await expect(part(page, "act-consequence")).not.toBeEmpty();
  await expect(page.getByRole("button", { name: confirm })).toBeVisible();
  await page.getByRole("button", { name: confirm }).click();
  await page.waitForURL((url) => url.pathname === application.path);
}

/** Books an approved application: loan operations submits, the supervisor checks. */
export async function book(page: Page, application: Captured): Promise<void> {
  await signInAs(page, "marco");
  await takeAct(
    page,
    application,
    "Submit for booking",
    "Confirm and submit for booking",
  );
  await expect(status(page)).toHaveText("Awaiting booking check");
  await signInAs(page, "ella");
  await takeAct(page, application, "Check and book", "Confirm, check and book");
}

/** A simulated service's card on the Simulation page. */
export const service = (page: Page, name: RegExp): Locator =>
  part(page, "simulated-service").filter({ hasText: name });

/** Sets a simulated service to fail on its next call. */
export async function armFailure(
  page: Page,
  name: RegExp,
  how: "outage" | "timeout",
): Promise<void> {
  await page.goto("/simulation");
  await service(page, name)
    .getByRole("button", { name: `Fail the next call: ${how}` })
    .click();
  await expect(part(page, "simulation-notice")).toBeVisible();
}

/**
 * Every simulated service answers normally: no failure is left armed.
 *
 * A failure a test left armed would be used up by whichever test next
 * calls that service, and fail it for a reason that is not its own. So
 * anything still armed is first set back, and only then reported.
 */
export async function expectNothingArmed(page: Page): Promise<void> {
  await page.goto("/simulation");
  await expect(part(page, "simulated-service")).toHaveCount(4);
  const leftArmed: string[] = [];
  for (const card of await part(page, "simulated-service").all()) {
    const next = await card.getByTestId("next-call").innerText();
    if (next === "Answers normally") continue;
    leftArmed.push(next);
    await card.getByRole("button", { name: "Answer normally" }).click();
    await expect(card.getByTestId("next-call")).toHaveText("Answers normally");
  }
  expect(leftArmed, "a simulated failure was left armed").toEqual([]);
}

/**
 * Corrections made to the console both editions share (ADR-005 R4, as
 * amended), each checked in a browser against whichever console the test
 * is pointed at.
 */
export const corrections = {
  /** An income of zero is said plainly at its field, and nothing is saved. */
  async incomeOfZero(page: Page): Promise<void> {
    await signInAs(page, "paolo");
    await page.goto("/applications/new");
    await part(page, "applicant-choice").filter({ hasText: "Maria Santos" }).click();
    await page.waitForURL(/applicantId=/);
    await field(page, "Amount (₱)").fill("150,000");
    await field(page, "Tenor (months)").fill("24");
    await field(page, "Declared monthly income (₱)").fill("0");
    await page.getByRole("button", { name: "Save draft" }).click();

    await expect(part(page, "declaredMonthlyIncome-error")).toHaveText(
      "Enter an income above zero, or leave it empty until it is known.",
    );
    await expect(shown(page.locator("main"))).not.toContainText(
      /Centavos|must not be less than/,
    );
    // Still the form, with what was typed: nothing was saved.
    expect(new URL(page.url()).pathname).toBe("/applications/new");
    await expect(field(page, "Amount (₱)")).toHaveValue("150,000");
  },

  /**
   * A table wider than a phone says that it scrolls; a wide screen needs
   * no telling. The test makes the rows it looks at: an application of
   * Maria Santos's, approved, for the Applications list, the rules of its
   * decision and the Bookings list; and one of Joel Reyes's, recommended,
   * for the Approvals list.
   */
  async tablesSayTheyScroll(page: Page): Promise<void> {
    const narrow = (page.viewportSize()?.width ?? 1280) < 640;
    /** The hint above the table with this test id, on the screen now. */
    const hintAbove = async (tableTestId: string) => {
      // Edition 2.0's Bookings page lists its rows in several tables, each
      // with its own hint; the first stands for them. Elsewhere there is one.
      const table = part(page, tableTestId).first();
      await expect(table).toBeVisible();
      // The hint is the element just before the box the table scrolls in.
      const hint = table.locator(
        "xpath=ancestor::div[contains(@class,'overflow-x-auto')][1]/preceding-sibling::*[@data-testid='scroll-hint'][1]",
      );
      await expect(hint).toHaveCount(1);
      if (narrow) {
        await expect(hint).toBeVisible();
        await expect(hint).toHaveText("Scroll sideways to see every column.");
      } else {
        await expect(hint).toBeHidden();
      }
      await expectNoSidewaysScroll(page);
    };

    await signInAs(page, "paolo");
    const approved = await submitFor(page, "Maria Santos", "150,000", "24");
    await expect(status(page)).toHaveText("Approved automatically");
    await hintAbove("decision-rules");
    await page.goto("/applications");
    await hintAbove("applications-list");

    const referred = await submitFor(page, "Joel Reyes", "200,000", "36");
    await page.getByRole("link", { name: "Recommend" }).click();
    // The system's own terms, which need no reason.
    await page.getByRole("button", { name: "Send the recommendation" }).click();
    await page.waitForURL((url) => url.pathname === referred.path);
    await signInAs(page, "rina");
    await page.goto("/approvals");
    await expect(
      page.getByRole("link", { name: referred.reference }),
    ).toBeVisible();
    await hintAbove("approvals-list");

    await signInAs(page, "marco");
    await page.goto("/bookings");
    await expect(
      part(page, "booking-row").filter({ hasText: approved.reference }),
    ).toBeVisible();
    await hintAbove("bookings-list");
  },
};
