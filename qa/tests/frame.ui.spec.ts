import { expect, test } from "@playwright/test";
import {
  expectNoSidewaysScroll,
  part,
  signInAs,
  status,
  submitFor,
} from "./support";

/**
 * Edition 1.0 is as it was. Edition 2.0's console wears the design of the
 * project's prototype; the console of edition 1.0, which is the same
 * program, shows none of it: its header of links, its one column, no
 * sidebar, no counts, no stages (ADR-005 R4).
 *
 * Spec: openspec/specs/console-look, "Edition 1.0 is as it was" and "The
 * sign-in page in each edition".
 */
test.describe("Edition 1.0: none of edition 2.0's look", () => {
  test("Paolo Tan's pages have the header of links they always had, and nothing of the prototype's look", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    await page.goto("/applications");
    await expect(
      page.getByRole("heading", { name: "Applications" }),
    ).toBeVisible();

    // The navigation is in the header, with the two links it has always had.
    // The frame's header: the one that is not part of the page inside it.
    const header = page.getByRole("banner");
    const nav = header.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link")).toHaveText([
      "Applications",
      "Simulation",
    ]);
    await expect(header).toContainText("WhiteBank Lending");
    await expect(header).toContainText("Simulated services");
    await expect(part(page, "edition-mark")).toHaveCount(0);

    const nothingOfTheLook = async () => {
      await expect(page.locator("[data-look]")).toHaveCount(0);
      await expect(page.locator("aside.wb-side")).toHaveCount(0);
      await expect(page.locator('[class*="wb-"]')).toHaveCount(0);
      await expect(page.getByTestId("counts")).toHaveCount(0);
      await expect(page.getByTestId("stages")).toHaveCount(0);
      await expect(page.getByTestId("case-columns")).toHaveCount(0);
      await expect(page.getByTestId("crumbs")).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Open navigation" }),
      ).toHaveCount(0);
    };
    await nothingOfTheLook();

    // An application's page: one column, the applicant first.
    await submitFor(page, "Maria Santos", "150,000", "24");
    await expect(status(page)).toHaveText("Approved automatically");
    await nothingOfTheLook();
    const applicant = (await part(page, "applicant-card").boundingBox())!;
    const decision = (await part(page, "decision-card").boundingBox())!;
    const history = (await part(page, "case-history").boundingBox())!;
    expect(decision.y).toBeGreaterThan(applicant.y + applicant.height - 1);
    expect(history.y).toBeGreaterThan(decision.y + decision.height - 1);

    // The type is the system's: edition 2.0's fonts are never asked for.
    const family = await page.evaluate(
      () => getComputedStyle(document.body).fontFamily,
    );
    expect(family).not.toContain("Manrope");
    await expectNoSidewaysScroll(page);
  });

  test("a view named in the address changes nothing: the whole list is shown", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    await submitFor(page, "Maria Santos", "150,000", "24");
    await page.goto("/applications");
    await expect(part(page, "application-row").first()).toBeVisible();
    const all = await part(page, "application-row").count();

    await page.goto("/applications?view=queue");

    await expect(
      page.getByRole("heading", { name: "Applications" }),
    ).toBeVisible();
    await expect(part(page, "application-row").first()).toBeVisible();
    await expect(part(page, "application-row")).toHaveCount(all);
    await expect(page.getByTestId("view-empty")).toHaveCount(0);
  });

  test("the sign-in page is as it was", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (request) => asked.push(request.url()));
    await page.goto("/sign-in");

    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByLabel("Username")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeVisible();
    await expect(page.locator("[data-look]")).toHaveCount(0);
    // No font of edition 2.0 is fetched for a page that does not use one.
    expect(asked.some((url) => /\.woff2(\?|$)/.test(url))).toBe(false);
  });
});
