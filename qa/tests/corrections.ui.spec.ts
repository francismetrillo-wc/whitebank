import { test } from "@playwright/test";
import { corrections } from "./support";

/**
 * Faults of the staff console that QA found on 29 November 2026 and that
 * were corrected in the code both editions share. Here against the console
 * of edition 1.0, at desktop and at phone size.
 *
 * Spec: openspec/changes/fix-what-qa-found/specs/system-editions.
 */
test.describe("Corrections to the console (edition 1.0)", () => {
  test("an income of zero is refused in plain words at its field, and nothing is saved", async ({
    page,
  }) => {
    await corrections.incomeOfZero(page);
  });

  test("a table wider than the screen says that it scrolls, and the page itself never scrolls sideways", async ({
    page,
  }) => {
    await corrections.tablesSayTheyScroll(page);
  });
});
