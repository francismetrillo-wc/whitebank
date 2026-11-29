import { expect, test, type Page } from "@playwright/test";
import { field, part, signInAs, status } from "./support";
import {
  applyInApp,
  failESignatureOnce,
  inApp,
  nothingSet,
  openApp,
  openInConsole,
  openOffer,
} from "./support-v2";

/**
 * Edition 2.0: a change in lending is on a staff member's screen without a
 * reload. The console has the page read its data again when lending says
 * that something changed; it asks nothing on a timer. A real browser
 * against the Docker Compose stack, with the staff console in one tab and
 * the borrower's page in another.
 *
 * Spec: openspec/specs/live-updates ("The
 * console shows a change without being reloaded").
 */

/** Marks the page, so that a later look can tell it was not reloaded. */
const leaveOpen = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { leftOpen: boolean }).leftOpen = true;
  });
const stillOpen = (page: Page) =>
  page.evaluate(() => (window as unknown as { leftOpen?: boolean }).leftOpen);

/** The page has its stream open: only then is a change sure to reach it. */
const listening = (page: Page) =>
  page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/live" && response.status() === 200,
  );

/** Opens a page of the console and waits until it is listening. */
async function openListening(page: Page, address: string): Promise<void> {
  const open = listening(page);
  await page.goto(address);
  await open;
}

test.describe("Edition 2.0: the console shows a change without being reloaded", () => {
  test.beforeEach(async ({ request }) => {
    await nothingSet(request);
  });
  test.afterEach(async ({ request }) => {
    await nothingSet(request);
  });

  test("Bookings shows Maria Santos's application as it arrives, and her application's page follows her signature", async ({
    page,
    context,
  }) => {
    await signInAs(page, "marco");
    await openListening(page, "/bookings");
    await expect(
      page.getByRole("heading", { name: "Bookings" }),
    ).toBeVisible();
    await leaveOpen(page);

    // In another tab, the borrower applies.
    const app = await context.newPage();
    await openApp(app);
    const reference = await applyInApp(app, "₱150,000", "24 months");

    // Marco Bautista's list has it, and he pressed nothing.
    const row = part(page, "booking-row").filter({ hasText: reference });
    await expect(row).toBeVisible({ timeout: 5_000 });
    await expect(row).toContainText("Maria Santos");
    expect(await stillOpen(page)).toBe(true);

    // He opens it: approved, its offer awaiting her, nothing to submit yet.
    await row.getByRole("link", { name: reference }).click();
    await expect(status(page)).toHaveText("Approved automatically");
    await expect(part(page, "offer-state")).toHaveText(
      "Sent to the borrower, awaiting acceptance",
    );
    await expect(
      page.getByRole("link", { name: "Submit for booking" }),
    ).toHaveCount(0);
    await leaveOpen(page);

    // She accepts and signs.
    await inApp(app, "back-home").click();
    await openOffer(app);
    await inApp(app, "accept-button").click();
    await expect(inApp(app, "offer-signed")).toBeVisible();

    // His page follows: ready for booking, and the submission is offered.
    await expect(status(page)).toHaveText("Ready for booking", {
      timeout: 5_000,
    });
    await expect(part(page, "offer-state")).toHaveText(
      "Accepted and signed by the borrower",
    );
    await expect(
      page.getByRole("link", { name: "Submit for booking", exact: true }),
    ).toBeVisible();
    expect(await stillOpen(page)).toBe(true);
  });

  test("an offer prepared at another desk shows on Marco Bautista's open page, which no longer offers to prepare it", async ({
    page,
    browser,
    request,
    baseURL,
  }) => {
    const app = await page.context().newPage();
    await openApp(app);
    await failESignatureOnce(request, "OUTAGE");
    const reference = await applyInApp(app, "₱150,000", "24 months");

    await signInAs(page, "marco");
    const open = listening(page);
    await openInConsole(page, reference, "bookings");
    await open;
    await expect(part(page, "offer-state")).toHaveText(
      "No offer has been prepared.",
    );
    await expect(
      page.getByRole("button", { name: "Prepare the offer" }),
    ).toBeVisible();
    await leaveOpen(page);

    const desk = await browser.newContext({ baseURL });
    const ellas = await desk.newPage();
    await signInAs(ellas, "ella");
    await openInConsole(ellas, reference, "bookings");
    await ellas.getByRole("button", { name: "Prepare the offer" }).click();
    await expect(part(ellas, "offer-state")).toHaveText(
      "Sent to the borrower, awaiting acceptance",
    );
    await desk.close();

    await expect(part(page, "offer-state")).toHaveText(
      "Sent to the borrower, awaiting acceptance",
      { timeout: 5_000 },
    );
    await expect(
      page.getByRole("button", { name: "Prepare the offer" }),
    ).toHaveCount(0);
    expect(await stillOpen(page)).toBe(true);
  });

  test("the Applications list shows Joel Reyes's referred application as it arrives", async ({
    page,
    context,
  }) => {
    await signInAs(page, "paolo");
    await openListening(page, "/applications");
    await leaveOpen(page);
    // How the console reads a page again: a request for its server
    // components. The test of the form below counts on seeing these.
    const readAgain: string[] = [];
    page.on("request", (sent) => {
      if (sent.headers().rsc !== undefined) readAgain.push(sent.url());
    });

    const app = await context.newPage();
    await openApp(app, "joel");
    const reference = await applyInApp(app, "₱200,000", "36 months");

    const row = part(page, "application-row").filter({ hasText: reference });
    await expect(row).toBeVisible({ timeout: 5_000 });
    await expect(row).toContainText("Joel Reyes");
    await expect(row).toContainText("Referred for review");
    expect(await stillOpen(page)).toBe(true);
    expect(readAgain.length).toBeGreaterThan(0);
  });

  test("a form is not refreshed under its user: what Paolo Tan typed is still there, and the page was not read again", async ({
    page,
    context,
  }) => {
    await signInAs(page, "paolo");
    const open = listening(page);
    await page.goto("/applications/new");
    await part(page, "applicant-choice")
      .filter({ hasText: "Maria Santos" })
      .click();
    await page.waitForURL(/applicantId=/);
    await open;
    await field(page, "Amount (₱)").fill("123,456");
    await field(page, "Tenor (months)").fill("18");
    // Every reading of this page by the console from here on is counted.
    const readAgain: string[] = [];
    page.on("request", (sent) => {
      if (sent.headers().rsc !== undefined) readAgain.push(sent.url());
    });

    const app = await context.newPage();
    await openApp(app);
    await applyInApp(app, "₱50,000", "12 months");
    // Long enough for a change to have reached a page that listens.
    await page.waitForTimeout(2_000);

    await expect(field(page, "Amount (₱)")).toHaveValue("123,456");
    await expect(field(page, "Tenor (months)")).toHaveValue("18");
    expect(readAgain).toEqual([]);
  });

  test("the browser holds no credential for the stream, and asks only the console", async ({
    page,
    context,
  }) => {
    const asked: { url: string; authorization: string | undefined }[] = [];
    page.on("request", (sent) =>
      asked.push({
        url: sent.url(),
        authorization: sent.headers().authorization,
      }),
    );
    await signInAs(page, "marco");
    await openListening(page, "/bookings");

    const app = await context.newPage();
    await openApp(app);
    const reference = await applyInApp(app, "₱50,000", "12 months");
    await expect(
      part(page, "booking-row").filter({ hasText: reference }),
    ).toBeVisible({ timeout: 5_000 });

    const console = new URL(page.url()).origin;
    expect(asked.some((one) => one.url === `${console}/live`)).toBe(true);
    for (const one of asked) {
      expect(one.url.startsWith(console), `the page asked ${one.url}`).toBe(
        true,
      );
      expect(one.authorization).toBeUndefined();
    }
    // Nothing the page keeps is a credential a script could read.
    expect(await page.evaluate(() => document.cookie)).not.toContain(
      "wb_session",
    );
    expect(
      await page.evaluate(() => JSON.stringify({ ...localStorage })),
    ).toBe("{}");
  });

  test("a visitor with no session gets no stream: sent to sign in, and a session the API no longer accepts is refused", async ({
    request,
    baseURL,
  }) => {
    const none = await request.get(`${baseURL}/live`, { maxRedirects: 0 });
    expect(none.status()).toBe(307);
    expect(none.headers().location).toBe("/sign-in");

    const stale = await request.get(`${baseURL}/live`, {
      headers: { Cookie: "wb_session=not-a-session" },
      maxRedirects: 0,
    });
    expect(stale.status()).toBe(401);
    expect(await stale.text()).toBe("");
  });
});
