import { expect, test } from "@playwright/test";
import { expectedEnvironment, signInAs } from "./support";

/**
 * The start page of the console, once signed in: who is signed in, and the
 * state of the system behind it.
 */
test.describe("Staff console: system status", () => {
  test.beforeEach(async ({ page }) => {
    // The start page is shown to a signed-in user only.
    await signInAs(page, "paolo");
    await page.goto("/");
    // The status streams in after the page shell. Every test below is about
    // what staff see once it has arrived, so wait until it is actually shown.
    await expect(page.getByTestId("system-status")).toBeVisible();
  });

  test("opens on the staff console", async ({ page }) => {
    await expect(page).toHaveTitle(/WhiteBank Lending/);
    await expect(
      page.getByRole("heading", { name: "Welcome, Paolo Tan" }),
    ).toBeVisible();
    await expect(page.getByTestId("welcome-role")).toBeVisible();
  });

  test("replaces the loading placeholder with the status", async ({ page }) => {
    await expect(page.getByTestId("system-status-loading")).toHaveCount(0);
  });

  test("shows that the API and its database are reachable", async ({ page }) => {
    await expect(page.getByTestId("status-api")).toBeVisible();
    await expect(page.getByTestId("status-api")).toHaveText("Running");
    await expect(page.getByTestId("status-database")).toHaveText("Connected");
    await expect(page.getByTestId("status-problem")).toHaveCount(0);
  });

  test("says plainly that external services are simulated", async ({ page }) => {
    await expect(page.getByTestId("status-external-services")).toBeVisible();
    await expect(page.getByTestId("status-external-services")).toHaveText(
      /simulated/i,
    );
  });

  test("names the environment it is running in", async ({ page }) => {
    await expect(page.getByTestId("status-environment")).toHaveText(
      expectedEnvironment,
    );
  });

  test("shows when the status was checked, as a date and time", async ({
    page,
  }) => {
    // Rendered in Philippine time, for example "Nov 28, 2026, 12:30:00 AM".
    await expect(page.getByTestId("status-checked")).toHaveText(
      /^[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2}:\d{2}\s?[AP]M$/,
    );
  });

  test("fits the screen without scrolling sideways", async ({ page }) => {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
