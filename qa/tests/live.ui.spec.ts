import { expect, test } from "@playwright/test";
import { signInAs } from "./support";

/**
 * Edition 1.0 has no live updates: its console opens no stream, and its
 * pages are read when they are loaded, as they always were (ADR-005 R4).
 *
 * Spec: openspec/changes/add-live-console-updates/specs/live-updates
 * ("Nothing of this in edition 1.0").
 */
test.describe("Edition 1.0: no stream of changes", () => {
  test("the console asks for no stream, on the Bookings list or anywhere else", async ({
    page,
  }) => {
    const asked: string[] = [];
    page.on("request", (sent) => asked.push(new URL(sent.url()).pathname));

    await signInAs(page, "marco");
    await page.goto("/bookings");
    await expect(page.getByRole("heading", { name: "Bookings" })).toBeVisible();
    await page.goto("/simulation");
    await page.goto("/bookings");
    // Long enough for a console that listened to have asked.
    await page.waitForTimeout(1_500);

    expect(asked.filter((path) => path === "/live")).toEqual([]);
    expect(asked.length).toBeGreaterThan(3);
  });
});
