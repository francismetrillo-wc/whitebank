import { expect, test } from "@playwright/test";
import {
  expectNoSidewaysScroll,
  field,
  part,
  password,
  signInAs,
  STAFF,
  type Who,
} from "./support";

/**
 * Signing in, and what each role is offered.
 *
 * Specs: openspec/specs/staff-access/spec.md ("Console sign-in and
 * sign-out"), and the console requirements of each capability for what a
 * role is offered and what it is told when a page is not its own.
 */
test.describe("Staff console: signing in", () => {
  test("sends a visitor without a session to the sign-in page", async ({
    page,
  }) => {
    await page.goto("/applications");

    await expect(page).toHaveURL(/\/sign-in/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    // The local run lists the demo users, to choose from.
    await expect(part(page, "demo-accounts")).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  test("refuses a wrong password, and says so without saying which part was wrong", async ({
    page,
  }) => {
    await page.goto("/sign-in");
    await field(page, "Username").fill(STAFF.paolo.username);
    await field(page, "Password").fill("not-the-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    // One sentence for a wrong username and a wrong password alike.
    await expect(part(page, "sign-in-error")).toHaveText(
      "The username or password is not correct.",
    );
    await expect(page).toHaveURL(/\/sign-in/);
    await expect(part(page, "current-user-name")).toHaveCount(0);
  });

  const offered: Record<Who, string[]> = {
    paolo: ["Applications", "Simulation"],
    rina: ["Approvals", "Simulation"],
    ben: ["Approvals", "Simulation"],
    marco: ["Bookings", "Simulation"],
    ella: ["Bookings", "Simulation"],
  };

  for (const who of Object.keys(STAFF) as Who[]) {
    test(`signs ${STAFF[who].name} in as ${STAFF[who].role}, and offers what that role works on`, async ({
      page,
    }) => {
      await signInAs(page, who);

      await expect(part(page, "current-user-role")).toContainText(
        STAFF[who].role,
      );
      const links = page.getByRole("navigation", { name: "Main" });
      await expect(links.getByRole("link")).toHaveText(offered[who]);
      await expectNoSidewaysScroll(page);
    });
  }

  test("lets a user sign in by choosing their name from the list of demo users", async ({
    page,
  }) => {
    await page.goto("/sign-in");
    await page.getByRole("button", { name: /Ella Reyes/ }).click();

    // Choosing a name fills in both fields; it does not sign in by itself.
    await expect(field(page, "Username")).toHaveValue(STAFF.ella.username);
    await expect(field(page, "Password")).toHaveValue(password);
    await expect(part(page, "current-user-name")).toHaveCount(0);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(part(page, "current-user-name")).toHaveText("Ella Reyes");
  });

  test("ends the session on signing out: the console asks to sign in again", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    await page.getByRole("button", { name: "Sign out" }).click();

    await expect(page).toHaveURL(/\/sign-in/);
    await page.goto("/applications");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test("tells a role that a page is not its own, and shows it no data", async ({
    page,
  }) => {
    await signInAs(page, "rina");
    await page.goto("/applications");
    await expect(
      page.getByRole("heading", { name: "Your role cannot see applications" }),
    ).toBeVisible();
    await expect(part(page, "application-row")).toHaveCount(0);

    await signInAs(page, "paolo");
    await page.goto("/bookings");
    await expect(
      page.getByRole("heading", { name: "Your role cannot see bookings" }),
    ).toBeVisible();
    await page.goto("/approvals");
    await expect(
      page.getByRole("heading", { name: "Your role cannot see approvals" }),
    ).toBeVisible();
  });
});
