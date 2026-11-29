import { expect, test } from "@playwright/test";
import {
  expectNoSidewaysScroll,
  part,
  shown,
  signInAs,
  status,
} from "./support";
import {
  applyInApp,
  appUrl,
  borrowersApplication,
  fillApply,
  inApp,
  loanServiceUrl,
  newestInConsole,
  nothingSet,
  openApp,
  pesos,
  profileOf,
  setFailure,
} from "./support-v2";

/**
 * Edition 2.0: the simulated borrower's app, and what arrives in the staff
 * console of the second system. A real browser against the Docker Compose
 * stack.
 *
 * Specs: openspec/specs/simulated-borrower-app,
 * channel-intake ("Console channel") and system-editions ("The console
 * says when it is edition 2.0").
 */
test.describe("The borrower's app (simulated)", () => {
  test.beforeEach(async ({ request }) => {
    await nothingSet(request);
  });
  test.afterEach(async ({ request }) => {
    await nothingSet(request);
  });

  test("says what it is, with Maria Santos signed in, and fits the screen on every screen", async ({
    page,
    request,
  }) => {
    await openApp(page);
    const { account } = await profileOf(request, "maria");

    await expect(inApp(page, "simulation-banner")).toContainText(
      "Simulation. This page stands in for the WhiteBank app",
    );
    await expect(inApp(page, "simulation-banner")).toContainText(
      "not a real banking app",
    );
    await expect(inApp(page, "account-name")).toHaveText(
      "Savings account ending 4821",
    );
    // The balance is the customer profile service's, written exactly.
    await expect(inApp(page, "account-balance")).toHaveText(
      pesos(account.balanceCentavos),
    );
    await expectNoSidewaysScroll(page);

    await fillApply(page, "₱150,000", "24 months");
    await expectNoSidewaysScroll(page);
    await inApp(page, "nav-notifications").click();
    await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
    await expectNoSidewaysScroll(page);
    await inApp(page, "nav-simulation").click();
    await expect(inApp(page, "simulated-service")).toHaveCount(3);
    await expectNoSidewaysScroll(page);
  });

  test("calls only the loan microservice, and holds no credential", async ({
    page,
  }) => {
    const called: string[] = [];
    const withAuthorization: string[] = [];
    page.on("request", (sent) => {
      called.push(sent.url());
      if (sent.headers().authorization) withAuthorization.push(sent.url());
    });

    await openApp(page);
    await applyInApp(page, "₱50,000", "12 months");
    await inApp(page, "back-home").click();
    await inApp(page, "nav-notifications").click();
    await inApp(page, "nav-simulation").click();
    await expect(inApp(page, "simulated-service")).toHaveCount(3);

    expect(called.length).toBeGreaterThan(5);
    for (const url of called) {
      expect(
        url.startsWith(appUrl) || url.startsWith(loanServiceUrl),
        `the page called ${url}`,
      ).toBe(true);
    }
    expect(withAuthorization).toEqual([]);
    // Nothing the page keeps is a credential: only who it acts as, and
    // which notifications were seen.
    const kept = await page.evaluate(() => ({ ...localStorage }));
    for (const key of Object.keys(kept)) {
      expect(key).toMatch(
        /^whitebank-sim\.(customer|seen\.CUS-\d{4})$/,
      );
    }
    expect(JSON.stringify(kept)).not.toMatch(/key|bearer|token/i);
  });

  test("switches to Joel Reyes, shows his account and none of Maria Santos's applications, and remembers him", async ({
    page,
    request,
  }) => {
    await openApp(page);
    const mariasReference = await applyInApp(page, "₱50,000", "12 months");
    await inApp(page, "back-home").click();
    await expect(inApp(page, "application-reference")).toHaveText(mariasReference);

    await inApp(page, "signed-in-as").selectOption({ label: "Joel Reyes" });

    const { account } = await profileOf(request, "joel");
    await expect(inApp(page, "greeting")).toHaveText("Good day, Joel");
    await expect(inApp(page, "account-name")).toHaveText(
      "Savings account ending 7356",
    );
    await expect(inApp(page, "account-balance")).toHaveText(
      pesos(account.balanceCentavos),
    );
    await expect(inApp(page, "screen")).not.toContainText(mariasReference);

    await page.goto(appUrl);
    await expect(inApp(page, "greeting")).toHaveText("Good day, Joel");
  });

  test("Maria Santos applies: the page says only that it was received, and the application is in the staff console, from the app", async ({
    page,
  }) => {
    await openApp(page);
    const reference = await applyInApp(page, "₱150,000", "24 months");

    await expect(inApp(page, "received")).toContainText("Application received");
    await expect(inApp(page, "received")).not.toContainText(/approv|declin|refer/i);

    await signInAs(page, "paolo");
    await expect(part(page, "edition-mark")).toHaveText("Edition 2.0");
    await page.goto("/applications");
    const row = part(page, "application-row").filter({ hasText: reference });
    await expect(row).toContainText("Maria Santos");
    await expect(row.getByTestId("application-channel")).toHaveText(
      "WhiteBank app (simulated)",
    );
    await expect(row).toContainText("₱150,000.00");
    await expect(row).toContainText("24 months");

    await row.getByRole("link", { name: reference }).click();
    await expect(part(page, "application-arrival")).toContainText(
      "Sent by the WhiteBank app (simulated) on Maria Santos's behalf",
    );
    await expect(part(page, "application-channel")).toHaveText(
      "WhiteBank app (simulated)",
    );
    // The income and the obligations are the customer profile service's.
    await expect(shown(page.getByText("₱78,000.00")).first()).toBeVisible();
    await expect(shown(page.getByText("₱12,000.00")).first()).toBeVisible();
    await expect(status(page)).toHaveText("Approved automatically");
    await expectNoSidewaysScroll(page);
  });

  test("a staff member's application reads as staff-assisted in the console of edition 2.0", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    await page.goto("/applications/new");
    await part(page, "applicant-choice").filter({ hasText: "Joel Reyes" }).click();
    await page.waitForURL(/applicantId=/);
    await page.getByRole("button", { name: "Save draft" }).click();
    await page.waitForURL(/\/applications\/[0-9a-f-]{36}/);

    await expect(part(page, "application-channel")).toHaveText("Staff-assisted");
    await expect(part(page, "application-arrival")).toContainText(
      "Created by Paolo Tan",
    );
    const reference = await part(page, "application-reference").innerText();
    await page.goto("/applications");
    await expect(
      part(page, "application-row")
        .filter({ hasText: reference })
        .getByTestId("application-channel"),
    ).toHaveText("Staff-assisted");
  });

  test("an amount outside the limits is refused in lending's words, and nothing is created", async ({
    page,
  }) => {
    const before = await newestInConsole(page, "Maria Santos");

    await openApp(page);
    await fillApply(page, "₱600,000", "24 months");
    await inApp(page, "apply-button").click();

    await expect(inApp(page, "problem-title")).toHaveText(
      "The amount or the tenor is outside what this product allows.",
    );
    await expect(inApp(page, "problem")).toContainText("₱500,000.00");
    await expect(inApp(page, "apply-form")).toBeVisible();
    // The newest applications are the ones that were there: none was made.
    expect(await newestInConsole(page, "Maria Santos")).toEqual(before);
  });

  test("Apply waits for the three consents: it cannot be pressed until they are ticked, says what it waits for, and makes no application", async ({
    page,
  }) => {
    const before = await newestInConsole(page, "Maria Santos");

    await openApp(page);
    await fillApply(page, "₱150,000", "24 months", false);
    const apply = inApp(page, "apply-button");
    const boxes = inApp(page, "consents").getByRole("checkbox");

    await expect(apply).toBeDisabled();
    await expect(inApp(page, "apply-waits")).toHaveText(
      "To apply, tick the three consents.",
    );

    await boxes.nth(0).check();
    await boxes.nth(1).check();
    await expect(apply).toBeDisabled();
    await expect(inApp(page, "apply-waits")).toHaveText(
      "To apply, tick the remaining consent.",
    );

    await boxes.nth(2).check();
    await expect(apply).toBeEnabled();
    await expect(inApp(page, "apply-waits")).toHaveText("");
    // The screen was not drawn again under her: the box still has the keyboard.
    await expect(boxes.nth(2)).toBeFocused();

    // Taking a consent back takes Apply back.
    await boxes.nth(0).uncheck();
    await expect(apply).toBeDisabled();
    await expectNoSidewaysScroll(page);

    // Nothing was sent, and nothing was made.
    await expect(inApp(page, "problem")).toHaveCount(0);
    await expect(inApp(page, "apply-form")).toBeVisible();
    expect(await newestInConsole(page, "Maria Santos")).toEqual(before);
  });

  test("applying again after the loan service gave no answer makes one application, and a new visit makes another", async ({
    page,
  }) => {
    const before = await newestInConsole(page, "Maria Santos");

    await openApp(page);
    await setFailure(page, "Loan service", "timeout");
    await inApp(page, "nav-home").click();
    await fillApply(page, "₱150,000", "24 months");
    await inApp(page, "apply-button").click();
    // The loan service did the work and did not answer: the page gives up.
    await expect(inApp(page, "problem-title")).toHaveText(
      "The loan service did not answer",
      { timeout: 30_000 },
    );
    await expect(inApp(page, "problem")).toContainText("safe to try again");

    await inApp(page, "apply-button").click();
    await expect(inApp(page, "received")).toBeVisible();
    const first = await inApp(page, "received-reference").innerText();
    // One application was made, not two: the newest is this one, and the
    // one before it is the one that was newest before.
    expect(await newestInConsole(page, "Maria Santos")).toEqual(
      [first, ...before].slice(0, 2),
    );

    await openApp(page);
    const second = await applyInApp(page, "₱50,000", "12 months");
    expect(second).not.toBe(first);
    expect(await newestInConsole(page, "Maria Santos")).toEqual([second, first]);
  });

  test("tells Joel Reyes when his application is received, and counts what is not yet seen", async ({
    page,
  }) => {
    await openApp(page, "joel");
    await expect(inApp(page, "application-card")).toBeVisible();
    // Whatever earlier runs left is seen first, so the count starts at none.
    await inApp(page, "nav-notifications").click();
    await inApp(page, "nav-home").click();
    await expect(inApp(page, "unseen-count")).toBeHidden();

    // Lending refers this one, so its arrival is the only news.
    const reference = await applyInApp(page, "₱200,000", "36 months");

    const toast = inApp(page, "toast").filter({ hasText: reference });
    await expect(toast).toHaveCount(1);
    await expect(toast).toContainText("Application received");
    await expect(toast).toContainText("₱200,000.00");
    await expect(inApp(page, "unseen-count")).toHaveText("1");

    await inApp(page, "bell").click();
    const newest = inApp(page, "notification").first();
    await expect(newest).toContainText("Application received");
    await expect(newest).toContainText(reference);
    await expect(inApp(page, "unseen-count")).toBeHidden();

    await inApp(page, "nav-home").click();
    await expect(inApp(page, "application-reference")).toHaveText(reference);
    await expect(inApp(page, "application-status")).toHaveText("Received");
  });

  test("tells Maria Santos twice when her application is approved and offered at once, without covering what she presses next", async ({
    page,
  }) => {
    await openApp(page);
    await expect(inApp(page, "application-card")).toBeVisible();
    await inApp(page, "nav-notifications").click();
    await inApp(page, "nav-home").click();
    await expect(inApp(page, "unseen-count")).toBeHidden();

    const reference = await applyInApp(page, "₱150,000", "24 months");

    const toasts = inApp(page, "toast").filter({ hasText: reference });
    await expect(toasts).toHaveCount(2);
    await expect(toasts.filter({ hasText: "Application received" })).toHaveCount(1);
    await expect(toasts.filter({ hasText: "Your offer is ready" })).toHaveCount(1);
    await expect(inApp(page, "unseen-count")).toHaveText("2");

    // The news lies over the top of the screen: the button is left clear.
    const button = await inApp(page, "back-home").boundingBox();
    for (const toast of await toasts.all()) {
      const box = await toast.boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual(button!.y);
    }
  });

  test("reports the customer profile service as unavailable (503), creates nothing, and succeeds on the next try", async ({
    page,
  }) => {
    const before = await newestInConsole(page, "Maria Santos");

    await openApp(page);
    await setFailure(page, "Customer profile service", "outage");
    await inApp(page, "nav-home").click();
    await expect(inApp(page, "armed-notice")).toBeVisible();
    await fillApply(page, "₱150,000", "24 months");
    await inApp(page, "apply-button").click();

    await expect(inApp(page, "problem-title")).toHaveText(
      "The customer profile service is unavailable (503)",
    );
    await expect(inApp(page, "problem")).toContainText("You can try again.");
    await expect(inApp(page, "apply-form")).toBeVisible();
    // The failure was used, so the notice is gone.
    await expect(inApp(page, "armed-notice")).toBeHidden();

    await inApp(page, "apply-button").click();
    await expect(inApp(page, "received")).toBeVisible();
    const made = await inApp(page, "received-reference").innerText();
    // Nothing was made by the try that failed: one application in all.
    expect(await newestInConsole(page, "Maria Santos")).toEqual(
      [made, ...before].slice(0, 2),
    );
  });

  test("reports the customer profile service as not answering (504)", async ({
    page,
  }) => {
    await openApp(page);
    await setFailure(page, "Customer profile service", "timeout");
    await inApp(page, "nav-home").click();
    await fillApply(page, "₱150,000", "24 months");
    await inApp(page, "apply-button").click();

    await expect(inApp(page, "problem-title")).toHaveText(
      "The customer profile service did not answer (504)",
      { timeout: 15_000 },
    );
    await expect(inApp(page, "problem")).toContainText("safe to try again");
  });

  test("reports the loan service itself as unavailable (503), and creates nothing", async ({
    page,
  }) => {
    const before = await newestInConsole(page, "Maria Santos");

    await openApp(page);
    await setFailure(page, "Loan service", "outage");
    await inApp(page, "nav-home").click();
    await fillApply(page, "₱150,000", "24 months");
    await inApp(page, "apply-button").click();

    await expect(inApp(page, "problem-title")).toHaveText(
      "The loan service is unavailable (503)",
    );
    await expect(inApp(page, "problem")).toContainText("Nothing was done.");
    await expect(inApp(page, "problem")).toContainText("You can try again.");
    await expect(inApp(page, "apply-form")).toBeVisible();
    // The newest applications are the ones that were there: none was made.
    expect(await newestInConsole(page, "Maria Santos")).toEqual(before);
  });

  test("the simulation screen shows three services, sets a failure and sets it back, and the page does not use a failure up by refreshing", async ({
    page,
  }) => {
    await openApp(page);
    await inApp(page, "nav-simulation").click();
    const services = inApp(page, "simulated-service");
    await expect(services).toHaveCount(3);
    await expect(services.nth(0)).toContainText("Loan service");
    await expect(services.nth(1)).toContainText("Customer profile service");
    await expect(services.nth(2)).toContainText("E-signature service");
    await expect(inApp(page, "screen")).not.toContainText(/fraud/i);
    for (const card of await services.all()) {
      await expect(card.getByTestId("next-call")).toHaveText("Answers normally");
    }
    await expect(inApp(page, "armed-notice")).toBeHidden();

    await setFailure(page, "Customer profile service", "outage");
    const profile = services.filter({ hasText: "Customer profile service" });
    await expect(profile.getByTestId("next-call")).toHaveText(
      "Next call: outage (503)",
    );
    // The notice is on every screen.
    for (const screen of ["nav-home", "nav-notifications", "nav-simulation"]) {
      await inApp(page, screen).click();
      await expect(inApp(page, "armed-notice")).toBeVisible();
    }

    // The dashboard would read the customer profile service every three
    // seconds. With a failure set it does not, so the failure is still set.
    await inApp(page, "nav-home").click();
    await page.waitForTimeout(10_000);
    await inApp(page, "nav-simulation").click();
    await expect(profile.getByTestId("next-call")).toHaveText(
      "Next call: outage (503)",
    );

    await setFailure(page, "E-signature service", "timeout");
    const eSignature = services.filter({ hasText: "E-signature service" });
    await eSignature.getByRole("button", { name: "Answer normally" }).click();
    await expect(eSignature.getByTestId("next-call")).toHaveText(
      "Answers normally",
    );
    await profile.getByRole("button", { name: "Answer normally" }).click();
    await expect(profile.getByTestId("next-call")).toHaveText("Answers normally");
    await expect(inApp(page, "armed-notice")).toBeHidden();
  });
});

test.describe("The borrower's app (simulated): a keyboard and a screen reader", () => {
  test("the page asks for news every three seconds without taking the focus, and names the unseen count on the bell", async ({
    page,
  }) => {
    await openApp(page);
    /** Waits until the page has asked for the dashboard twice more. */
    const twoRefreshes = async () => {
      for (let asked = 0; asked < 2; asked += 1) {
        await page.waitForResponse(
          (response) =>
            response.url().endsWith("/dashboard") && response.status() === 200,
        );
      }
    };

    // On the dashboard: the way to apply keeps the focus through refreshes.
    await inApp(page, "apply-link").focus();
    await twoRefreshes();
    await expect(inApp(page, "apply-link")).toBeFocused();

    // On the simulation screen: a button keeps it too.
    await inApp(page, "nav-simulation").click();
    const outage = inApp(page, "simulated-service")
      .filter({ hasText: "E-signature service" })
      .getByRole("button", { name: "Fail the next call: outage" });
    await outage.focus();
    await twoRefreshes();
    await expect(outage).toBeFocused();

    // The bell says how many notifications are not yet seen.
    await inApp(page, "nav-notifications").click();
    await expect(inApp(page, "bell")).toHaveAttribute(
      "aria-label",
      "Notifications",
    );
    await inApp(page, "nav-home").click();
    // Her application is approved and offered at once: two pieces of news.
    await applyInApp(page, "₱50,000", "12 months");
    await expect(inApp(page, "bell")).toHaveAttribute(
      "aria-label",
      "Notifications, 2 not yet seen",
    );
  });
});

test.describe("One command starts both systems", () => {
  test("each system states its edition, every service answers its health, and the page is served", async ({
    request,
  }) => {
    const edition = async (url: string) =>
      ((await (await request.get(`${url}/api/health`)).json()) as {
        edition: string;
      }).edition;

    expect(await edition("http://localhost:3001")).toBe("1.0");
    expect(await edition("http://localhost:4001")).toBe("2.0");
    for (const port of [4003, 4004, 4005, 4006]) {
      const response = await request.get(`http://localhost:${port}/health`);
      expect(response.status(), `health at ${port}`).toBe(200);
    }
    expect((await request.get(appUrl)).status()).toBe(200);
  });

  test("the two systems share no application, and edition 1.0 shows no edition and no channel", async ({
    page,
    request,
  }) => {
    // An application made in edition 2.0 through the app...
    await openApp(page);
    const reference = await applyInApp(page, "₱50,000", "12 months");

    // ...is not in the system of edition 1.0, which knows nothing of the app.
    const signIn = await request.post("http://localhost:3001/api/auth/sign-in", {
      data: {
        username: "paolo.tan",
        password: process.env.QA_DEMO_PASSWORD ?? "whitebank-demo",
      },
    });
    const { token } = (await signIn.json()) as { token: string };
    const listed = await request.get("http://localhost:3001/api/applications", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const inEditionOne = (await listed.json()) as Record<string, unknown>[];
    // By its id, which is its own. Not by its reference: each system
    // numbers its applications from APP-000001, so the same reference
    // names one application in each and says nothing about either.
    const { id } = await borrowersApplication(request, "maria", reference);
    expect(inEditionOne.map((one) => one.id)).not.toContain(id);
    const opened = await request.get(
      `http://localhost:3001/api/applications/${id}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(opened.status()).toBe(404);
    for (const one of inEditionOne) expect(one).not.toHaveProperty("channel");
    const channel = await request.get(
      "http://localhost:3001/api/channel/customers/CUS-0001/applications",
    );
    expect(channel.status()).toBe(404);

    // And the other way: a draft Paolo Tan saves in edition 1.0 does not
    // exist in edition 2.0, where he signs in separately.
    const applicants = (await (
      await request.get("http://localhost:3001/api/applicants", {
        headers: { Authorization: `Bearer ${token}` },
      })
    ).json()) as { id: string; fullName: string }[];
    const draft = (await (
      await request.post("http://localhost:3001/api/applications", {
        headers: { Authorization: `Bearer ${token}` },
        data: {
          applicantId: applicants.find((one) => one.fullName === "Maria Santos")!.id,
          productCode: "PL",
        },
      })
    ).json()) as { id: string };
    const signInTwo = await request.post("http://localhost:4001/api/auth/sign-in", {
      data: {
        username: "paolo.tan",
        password: process.env.QA_DEMO_PASSWORD ?? "whitebank-demo",
      },
    });
    const two = (await signInTwo.json()) as { token: string };
    // A session of one system is nothing to the other.
    const withOnesSession = await request.get(
      "http://localhost:4001/api/applications",
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(withOnesSession.status()).toBe(401);
    const inTwo = await request.get(
      `http://localhost:4001/api/applications/${draft.id}`,
      { headers: { Authorization: `Bearer ${two.token}` } },
    );
    expect(inTwo.status()).toBe(404);
  });
});
