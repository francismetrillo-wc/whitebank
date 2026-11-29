import { expect, test } from "@playwright/test";
import { expectNoSidewaysScroll, part, signInAs } from "./support";
import { appUrl, loanServiceUrl, nothingSet } from "./support-v2";

/**
 * Edition 2.0: the application the stack starts with (spec:
 * simulated-borrower-app, "One application is prepared when the stack
 * starts"). The PRD's F2 begins with Joel Reyes's case already referred,
 * so the page's server sends his application when it starts, through the
 * loan microservice, once for a database.
 *
 * What this can show: that the page's server says the preparation ended
 * with the application made or already there, and that lending has it,
 * because a repeat with its key is answered 200 and not 201. The health
 * answer is waited for first: the page is healthy before the preparation
 * is done, and a test that asked lending at once could make the
 * application itself. What it cannot show on a stack that has been used:
 * that it is still referred. Someone may have taken it further by hand,
 * which is what it is there for.
 */

/** What prepare.js sends, written out: the test does not import what it tests. */
const PREPARED = {
  customer: "CUS-0002",
  key: "prepared-f2-joel-reyes",
  body: {
    requestedAmountCentavos: 20_000_000,
    requestedTenorMonths: 36,
    consentCreditBureau: true,
    consentDataProcessing: true,
    consentTerms: true,
  },
};

test.describe("Edition 2.0: the application prepared when the stack starts", () => {
  test.beforeEach(async ({ request }) => {
    await nothingSet(request);
  });

  /** Scenario: In the running stack. */
  test("Joel Reyes's application for ₱200,000 over 36 months was made when the stack started, and a repeat makes no second one", async ({
    page,
    request,
  }) => {
    // The preparation may still be trying: it is given all the time it
    // can take, which is longer than a test is otherwise allowed.
    test.setTimeout(300_000);
    const send = () =>
      request.post(
        `${loanServiceUrl}/customers/${PREPARED.customer}/applications`,
        { headers: { "Idempotency-Key": PREPARED.key }, data: PREPARED.body },
      );

    // The stack's own word for what became of the preparation.
    const prepared = async () =>
      (
        (await (await request.get(`${appUrl}/health`)).json()) as {
          preparedApplication: string;
        }
      ).preparedApplication;
    await expect
      .poll(prepared, {
        message: "the preparation has ended",
        timeout: 240_000,
      })
      .not.toBe("pending");
    expect(["made", "already there"]).toContain(await prepared());

    // 200, not 201: lending had it before this test asked.
    const first = await send();
    expect(first.status(), "the prepared application was already there").toBe(
      200,
    );
    const { application } = (await first.json()) as {
      application: { id: string; reference: string };
    };
    expect(application.reference).toMatch(/^APP-\d+$/);

    // And asking again gives the same one.
    const again = await send();
    expect(again.status()).toBe(200);
    expect((await again.json()).application.id).toBe(application.id);

    // A loan officer sees it as any application from the borrower's app.
    await signInAs(page, "paolo");
    await page.goto(`/applications/${application.id}`);
    await expect(part(page, "application-reference")).toHaveText(
      application.reference,
    );
    await expect(part(page, "application-arrival")).toContainText(
      "Sent by the WhiteBank app (simulated) on Joel Reyes's behalf",
    );
    await expect(part(page, "application-channel")).toHaveText(
      "WhiteBank app (simulated)",
    );
    await expect(page.getByText("₱200,000.00").first()).toBeVisible();
    await expect(page.getByText("36 months").first()).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
});
