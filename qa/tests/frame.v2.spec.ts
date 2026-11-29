import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  book,
  expectNoSidewaysScroll,
  part,
  saveDraft,
  signInAs,
  STAFF,
  status,
  submitFor,
  type Who,
} from "./support";
import {
  applyInApp,
  inApp,
  nothingSet,
  openApp,
  openInConsole,
  signOfferInApp,
} from "./support-v2";

/**
 * Edition 2.0: the console wears the design of the project's prototype. A
 * sidebar and a top bar, the role's links and views of its own list, the
 * Bookings page laid out as the prototype's Booking screen, the stages of
 * an application and its two columns. A real browser against the Docker
 * Compose stack, on a wide screen and at phone size.
 *
 * What the look must never do is tested here too: it draws nothing for
 * what is not built, asks no other site for anything, and gives nobody an
 * act the API did not.
 *
 * Spec: openspec/specs/console-look.
 */
const isNarrow = (page: Page) => (page.viewportSize()?.width ?? 1280) < 860;
const mainNav = (page: Page) => page.locator('nav[aria-label="Main"]');
const menuButton = (page: Page) =>
  page.getByRole("button", { name: "Open navigation" });

/** Brings the navigation onto the screen: on a phone it opens from a button. */
async function showNavigation(page: Page): Promise<void> {
  if (isNarrow(page)) await menuButton(page).click();
  await expect(mainNav(page).locator("a").first()).toBeVisible();
}

/** The row of an application in a list of the Bookings page. */
const bookingRow = (page: Page, reference: string): Locator =>
  part(page, "booking-row").filter({ hasText: reference });

/** Shows the checklist of the application in this row, in the panel beside the lists. */
async function chooseChecklist(page: Page, reference: string): Promise<void> {
  await bookingRow(page, reference)
    .getByRole("link", { name: "Checklist" })
    .click();
  await page.waitForURL(/[?&]open=[0-9a-f-]{36}/);
  await expect(part(page, "panel-open")).toHaveText(`Open ${reference}`);
}

test.describe("Edition 2.0: the console's frame and look", () => {
  test.beforeEach(async ({ request }) => {
    await nothingSet(request);
  });

  /** Scenario: A sidebar and a top bar in edition 2.0. */
  test("Paolo Tan's Applications page is framed by a sidebar with his links and a top bar with who he is", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    await page.goto("/applications");
    await expect(
      page.getByRole("heading", { name: "Applications" }),
    ).toBeVisible();

    // The top bar is the page's header, at every size.
    const header = page.locator("header.wb-top");
    await expect(header.getByTestId("edition-mark")).toHaveText("Edition 2.0");
    await expect(header.getByTestId("edition-mark")).toBeVisible();
    await expect(header.getByText("Simulated services")).toBeVisible();
    await expect(header.getByTestId("current-user-name")).toHaveText(
      "Paolo Tan",
    );
    await expect(header.getByTestId("current-user-name")).toBeVisible();
    await expect(header.getByTestId("current-user-role")).toHaveText(
      "Loan officer",
    );
    await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();

    await showNavigation(page);
    const links = mainNav(page).locator("a");
    await expect(links.locator(".wb-nl")).toHaveText([
      "Work queue",
      "Applications",
      "New application",
      "Simulation",
    ]);
    await expect(
      mainNav(page).getByRole("link", { name: "Applications", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(mainNav(page).locator('a[aria-current="page"]')).toHaveCount(
      1,
    );

    // The navigation is in a sidebar at the left edge, the height of the window.
    // (On a phone it slides in: wait until it has arrived.)
    const side = page.locator("aside.wb-side");
    await expect.poll(async () => (await side.boundingBox())?.x).toBe(0);
    const sidebar = await side.boundingBox();
    expect(sidebar?.y).toBe(0);
    expect(sidebar?.height).toBe(page.viewportSize()?.height);
    if (!isNarrow(page)) {
      await expect(part(page, "crumbs")).toHaveText("Applications");
      const content = await page.locator("main").boundingBox();
      expect(content!.x).toBeGreaterThanOrEqual(sidebar!.width);
    }
    await expectNoSidewaysScroll(page);
  });

  /** Scenario: On a phone the navigation opens from a button. */
  test("on a phone the navigation is closed, opens from a button, and closes when a link is followed", async ({
    page,
  }) => {
    await signInAs(page, "marco");
    await page.goto("/bookings");
    await expect(page.getByRole("heading", { name: "Bookings" })).toBeVisible();
    const simulation = mainNav(page).locator('a[href="/simulation"]');

    if (!isNarrow(page)) {
      // A wide screen always has the sidebar, and no button for it.
      await expect(simulation).toBeVisible();
      await expect(menuButton(page)).toBeHidden();
      return;
    }

    await expect(simulation).toBeHidden();
    await expect(part(page, "current-user-name")).toHaveText("Marco Bautista");
    await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    await expectNoSidewaysScroll(page);

    await menuButton(page).click();
    await expect(simulation).toBeVisible();
    await expectNoSidewaysScroll(page);

    await simulation.click();
    await expect(
      page.getByRole("heading", { name: "Simulation" }),
    ).toBeVisible();
    await expect(simulation).toBeHidden();
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
    await expectNoSidewaysScroll(page);
  });

  /** Scenario: Every link leads to a page. */
  for (const who of ["paolo", "rina", "marco", "ella"] as Who[]) {
    test(`every link of ${STAFF[who].name}'s sidebar leads to a page that exists and is theirs to see`, async ({
      page,
    }) => {
      await signInAs(page, who);
      await page.goto("/");
      const links = mainNav(page).locator("a");
      const count = await links.count();
      expect(count).toBeGreaterThanOrEqual(2);

      for (let index = 0; index < count; index += 1) {
        await showNavigation(page);
        const link = links.nth(index);
        const name = await link.locator(".wb-nl").innerText();
        const href = await link.getAttribute("href");
        await link.click();
        await page.waitForURL((url) => url.pathname + url.search === href, {
          timeout: 10_000,
        });

        await expect(
          page.getByRole("heading", { level: 1 }),
          `the page behind "${name}" has a heading`,
        ).toBeVisible();
        await expect(part(page, "role-notice")).toHaveCount(0);
        await expect(part(page, "not-found-notice")).toHaveCount(0);
        await expect(links.nth(index)).toHaveAttribute("aria-current", "page");
        await expectNoSidewaysScroll(page);
      }
    });
  }

  /** Scenario: The palette and the type are the prototype's. */
  test("the sidebar is the prototype's ink, the page is set in Manrope and a reference in JetBrains Mono", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    const draft = await saveDraft(page, "Maria Santos", "150,000", "24");
    await page.goto("/applications");
    await expect(
      page.getByRole("link", { name: draft.reference }),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const styles = await page.evaluate(() => {
      const of = (selector: string) =>
        getComputedStyle(document.querySelector(selector) as Element);
      return {
        sidebar: of("aside.wb-side").backgroundColor,
        page: of('[data-look="prototype"]').fontFamily,
        reference: of('[data-testid="application-row"] a').fontFamily,
        // Not only named in a rule: the browser has the files and can draw with them.
        manrope: document.fonts.check('16px "Manrope Variable"'),
        mono: document.fonts.check('16px "JetBrains Mono Variable"'),
      };
    });

    expect(styles.sidebar).toBe("rgb(45, 45, 61)");
    expect(styles.page).toMatch(/^"?Manrope Variable"?/);
    expect(styles.reference).toMatch(/^"?JetBrains Mono Variable"?/);
    expect(styles.manrope).toBe(true);
    expect(styles.mono).toBe(true);
  });

  /** Scenario: No request leaves the console. */
  test("the sign-in page, the Applications list and an application's page ask nothing of another site", async ({
    page,
  }) => {
    const asked: string[] = [];
    page.on("request", (request) => asked.push(request.url()));

    await signInAs(page, "paolo");
    const draft = await saveDraft(page, "Maria Santos", "150,000", "24");
    await page.goto("/applications");
    await expect(
      part(page, "application-row").filter({ hasText: draft.reference }),
    ).toBeVisible();
    await page.goto(draft.path);
    await expect(part(page, "application-reference")).toHaveText(
      draft.reference,
    );
    await page.evaluate(() => document.fonts.ready);

    const origin = new URL(page.url()).origin;
    expect(asked.length).toBeGreaterThan(10);
    // The fonts are among what was asked for, and the console served them.
    expect(asked.some((url) => /\.woff2(\?|$)/.test(url))).toBe(true);
    for (const url of asked) {
      expect(
        url.startsWith(`${origin}/`) || url.startsWith("data:"),
        `the page asked ${url}`,
      ).toBe(true);
    }
  });

  /** Scenario: The sign-in page in each edition (edition 2.0). */
  test("the sign-in page wears the look, and says and asks what it always did", async ({
    page,
  }) => {
    await page.goto("/sign-in");

    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByLabel("Username")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeVisible();
    await expect(part(page, "demo-accounts")).toBeVisible();
    await expect(page.locator('[data-look="prototype"]')).toHaveCount(1);
    // Nobody is signed in, and the page names nobody.
    await expect(part(page, "current-user-name")).toHaveCount(0);
    await expect(page.locator("aside")).toHaveCount(0);
    await expectNoSidewaysScroll(page);
  });

  /**
   * Scenarios: Marco Bautista's Bookings page; The panel offers a user only
   * what the API allows.
   */
  test("the Bookings page lists a signed application as ready to book with its checklist beside it, and offers each user only their own act", async ({
    page,
    context,
  }) => {
    await openApp(page);
    const reference = await applyInApp(page, "₱150,000", "24 months");
    await inApp(page, "back-home").click();
    await signOfferInApp(page, "maria");

    // Marco Bautista: it is ready to book, and the count says what the list holds.
    const staff = await context.newPage();
    await signInAs(staff, "marco");
    await staff.goto("/bookings");
    const ready = part(staff, "bookings-ready");
    await expect(
      ready.getByTestId("booking-row").filter({ hasText: reference }),
    ).toBeVisible();
    await expect(bookingRow(staff, reference)).toContainText("Maria Santos");
    await expect(bookingRow(staff, reference)).toContainText(
      "Ready for booking",
    );
    const counted = part(staff, "count").filter({ hasText: "Ready to book" });
    await expect(counted.locator("b")).toHaveText(
      String(await ready.getByTestId("booking-row").count()),
    );
    // Counts are of rows. No figure on the page is a sum of money.
    for (const figure of await part(staff, "count")
      .locator("b")
      .allInnerTexts()) {
      expect(figure).toMatch(/^\d+$/);
    }

    await chooseChecklist(staff, reference);
    const panel = part(staff, "checklist-panel");
    await expect(part(staff, "panel-applicant")).toHaveText("Maria Santos");
    await expect(panel.getByTestId("panel-line")).toHaveCount(4);
    await expect(
      panel.locator('[data-testid="panel-line"][data-met="yes"]'),
    ).toHaveCount(4);
    await expect(panel.getByTestId("panel-line").first()).toContainText("Met.");
    if (!isNarrow(staff)) {
      // Beside the lists, as on the prototype's Booking screen.
      const lists = await ready.boundingBox();
      const beside = await panel.boundingBox();
      expect(beside!.x).toBeGreaterThanOrEqual(lists!.x + lists!.width);
    }
    await expectNoSidewaysScroll(staff);

    // The act leads to the page where it is confirmed; nothing has happened yet.
    await panel.getByRole("link", { name: "Submit for booking" }).click();
    await staff.waitForURL(/\/booking\/submit$/);
    await expect(
      staff.getByRole("heading", { name: new RegExp(reference) }),
    ).toBeVisible();
    await staff
      .getByRole("button", { name: "Confirm and submit for booking" })
      .click();
    await staff.waitForURL(/\/applications\/[0-9a-f-]{36}$/);
    await expect(status(staff)).toHaveText("Awaiting booking check");

    // Now it waits for its check. Its maker is offered nothing.
    await staff.goto("/bookings");
    await expect(
      part(staff, "bookings-checking")
        .getByTestId("booking-row")
        .filter({ hasText: reference }),
    ).toBeVisible();
    await expect(
      ready.getByTestId("booking-row").filter({ hasText: reference }),
    ).toHaveCount(0);
    await chooseChecklist(staff, reference);
    await expect(part(staff, "panel-acts")).toHaveCount(0);
    await expect(
      panel.getByRole("link", {
        name: /^(Submit for booking|Check and book)$/,
      }),
    ).toHaveCount(0);
    await expect(part(staff, "panel-waiting")).toContainText("supervisor");

    // Ella Reyes is offered the check, and only the check.
    await signInAs(staff, "ella");
    await staff.goto("/bookings");
    await chooseChecklist(staff, reference);
    await expect(
      part(staff, "checklist-panel").getByRole("link", {
        name: "Check and book",
      }),
    ).toBeVisible();
    await expect(
      part(staff, "checklist-panel").getByRole("link", {
        name: "Submit for booking",
      }),
    ).toHaveCount(0);
  });

  /** Scenarios: A view filters the role's own list; A view the page does not know. */
  test("Documents and signing shows an application awaiting its borrower, Booking exceptions does not, and an unknown view shows the whole list", async ({
    page,
    context,
  }) => {
    await openApp(page);
    const reference = await applyInApp(page, "₱50,000", "12 months");

    const staff = await context.newPage();
    await signInAs(staff, "marco");
    await staff.goto("/bookings?view=signing");
    await expect(
      staff.getByRole("heading", { name: "Documents and signing" }),
    ).toBeVisible();
    await expect(bookingRow(staff, reference)).toBeVisible();
    // Everything this view shows is awaiting its borrower.
    for (const text of await part(
      staff,
      "application-status",
    ).allInnerTexts()) {
      expect(["Approved", "Approved automatically"]).toContain(text);
    }

    await staff.goto("/bookings?view=exceptions");
    await expect(
      staff.getByRole("heading", { name: "Booking exceptions" }),
    ).toBeVisible();
    await expect(bookingRow(staff, reference)).toHaveCount(0);
    // Either nothing has failed, and the page says so, or what it lists has.
    const failed = part(staff, "application-status");
    if ((await failed.count()) === 0) {
      await expect(part(staff, "view-empty")).toHaveText(
        "No booking has failed.",
      );
    } else {
      for (const text of await failed.allInnerTexts()) {
        expect(text).toBe("Booking failed");
      }
    }

    await staff.goto("/bookings?view=everything");
    await expect(
      staff.getByRole("heading", { name: "Bookings" }),
    ).toBeVisible();
    await expect(bookingRow(staff, reference)).toBeVisible();

    // The link to the view counts its rows.
    await staff.goto("/bookings?view=signing");
    await expect(bookingRow(staff, reference)).toBeVisible();
    const rows = await part(staff, "booking-row").count();
    await showNavigation(staff);
    await expect(
      mainNav(staff)
        .locator('a[href="/bookings?view=signing"]')
        .getByTestId("nav-count"),
    ).toHaveText(String(rows));
  });

  /** Scenario: Maria Santos's loan moves along the stages. */
  test("Maria Santos's loan is at Offer when she has applied, at Booking when she has signed, and at Released once booked", async ({
    page,
    context,
  }) => {
    const current = (console: Page) =>
      part(console, "stages")
        .locator('[aria-current="step"]')
        .getByTestId("stage-name");
    await openApp(page);
    const reference = await applyInApp(page, "₱150,000", "24 months");
    await inApp(page, "back-home").click();

    const staff = await context.newPage();
    await signInAs(staff, "marco");
    const application = await openInConsole(staff, reference, "bookings");
    await expect(part(staff, "stage-name")).toHaveText([
      "Application",
      "Decision",
      "Review",
      "Approval",
      "Offer",
      "Booking",
      "Released",
    ]);
    await expect(current(staff)).toHaveText("Offer");
    await expect(
      part(staff, "stages").locator('[data-state="passed"]'),
    ).toHaveCount(4);

    await signOfferInApp(page, "maria");
    await staff.goto(application.path);
    await expect(status(staff)).toHaveText("Ready for booking");
    await expect(current(staff)).toHaveText("Booking");

    await book(staff, application);
    await expect(status(staff)).toHaveText("Booked");
    await expect(current(staff)).toHaveText("Released");
    await expect(
      part(staff, "stages").locator('[data-state="passed"]'),
    ).toHaveCount(6);
    await expectNoSidewaysScroll(staff);

    // Disbursements lists it, and the link counts the rows of that view.
    await signInAs(staff, "marco");
    await staff.goto("/bookings?view=released");
    await expect(
      staff.getByRole("heading", { name: "Disbursements" }),
    ).toBeVisible();
    await expect(bookingRow(staff, reference)).toContainText("Booked");
    const released = await part(staff, "booking-row").count();
    await expect(part(staff, "counts")).toContainText(
      "in the list, not only this view",
    );
    await showNavigation(staff);
    await expect(
      mainNav(staff)
        .locator('a[href="/bookings?view=released"]')
        .getByTestId("nav-count"),
    ).toHaveText(String(released));
  });

  /** Scenario: Where a declined application stopped (in a browser). */
  test("Ramon Cruz's application, declined by the policy, is marked as stopped at Decision", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    await submitFor(page, "Ramon Cruz", "50,000", "12");
    await expect(status(page)).toHaveText("Declined");

    const stopped = part(page, "stages").locator('[data-state="stopped"]');
    await expect(stopped.getByTestId("stage-name")).toHaveText("Decision");
    // Said in words too, for whoever does not see the colour.
    await expect(stopped).toHaveText("Decision: stopped here");
    await expect(
      part(page, "stages").locator('[aria-current="step"]'),
    ).toHaveCount(0);
  });

  /** Scenario: Two columns on a wide screen, one on a phone. */
  test("an application's page is in two columns on a wide screen and in one on a phone", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    await submitFor(page, "Maria Santos", "150,000", "24");
    await expect(status(page)).toHaveText("Approved automatically");

    const main = part(page, "case-main");
    const side = part(page, "case-side");
    await expect(main.getByTestId("decision-card")).toBeVisible();
    await expect(side.getByTestId("case-history")).toBeVisible();
    const left = (await main.boundingBox())!;
    const right = (await side.boundingBox())!;

    if (isNarrow(page)) {
      // One column: the history is below what was decided.
      expect(right.y).toBeGreaterThanOrEqual(left.y + left.height);
      expect(Math.round(right.x)).toBe(Math.round(left.x));
    } else {
      // Two: the history is to the right of the decision, at the same height.
      expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
      expect(Math.round(right.y)).toBe(Math.round(left.y));
    }
    await expectNoSidewaysScroll(page);
  });

  test("the lists are headed by counts of their rows, which say what they count", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    await submitFor(page, "Joel Reyes", "200,000", "36");
    await expect(status(page)).toHaveText("Referred for review");
    await page.goto("/applications");
    await expect(part(page, "application-row").first()).toBeVisible();

    const rows = await part(page, "application-row").count();
    await expect(part(page, "counts")).toContainText(
      `of the ${rows} listed below`,
    );
    const queue = part(page, "count").filter({ hasText: "In the work queue" });
    const queued = Number(await queue.locator("b").innerText());
    expect(queued).toBeGreaterThanOrEqual(1);

    // The work queue lists exactly the rows that were counted.
    await page.goto("/applications?view=queue");
    await expect(
      page.getByRole("heading", { name: "Work queue" }),
    ).toBeVisible();
    await expect(part(page, "application-row")).toHaveCount(queued);
    for (const text of await part(page, "application-status").allInnerTexts()) {
      expect(["Referred for review", "Submitted, not yet decided"]).toContain(
        text,
      );
    }

    await signInAs(page, "rina");
    await page.goto("/approvals");
    await expect(
      page.getByRole("heading", { name: "Approvals" }),
    ).toBeVisible();
    // Here too the counts say what they count.
    await expect(part(page, "counts")).toContainText("every row listed below");
    await expect(
      part(page, "count")
        .filter({ hasText: "Awaiting a decision" })
        .locator("b"),
    ).toHaveText(String(await part(page, "approval-row").count()));
    await expectNoSidewaysScroll(page);
  });
});
