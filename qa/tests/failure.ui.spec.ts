import { expect, test } from "@playwright/test";
import {
  armFailure,
  expectNothingArmed,
  part,
  service,
  signInAs,
  status,
  submitFor,
  takeAct,
} from "./support";

/**
 * A simulated service that fails, and what the console shows and offers.
 * These tests arm a failure for the whole system, so each uses it up and
 * checks that nothing is left armed.
 *
 * Specs: openspec/specs/simulated-services/spec.md (the console
 * requirements), openspec/specs/credit-decision/spec.md and
 * openspec/specs/booking/spec.md ("Console booked loan and failed
 * booking").
 */
test.describe("Failure and retry", () => {
  test.afterEach(async ({ page }) => {
    await expectNothingArmed(page);
  });

  test("shows the four simulated services, and says on every page when a failure is armed", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    await page.goto("/simulation");
    await expect(part(page, "simulated-service")).toHaveCount(4);
    for (const name of [
      /credit bureau/i,
      /screening/i,
      /core banking/i,
      /disbursement/i,
    ]) {
      await expect(service(page, name).getByTestId("next-call")).toHaveText(
        "Answers normally",
      );
    }

    await armFailure(page, /credit bureau/i, "outage");
    await page.goto("/applications");
    await expect(part(page, "simulation-notice")).toContainText(
      /credit bureau/i,
    );

    // Set back, the notice goes.
    await page.goto("/simulation");
    await service(page, /credit bureau/i)
      .getByRole("button", { name: "Answer normally" })
      .click();
    await expect(part(page, "simulation-notice")).toHaveCount(0);
  });

  test("refers an application when the credit bureau is down, and decides it when the decision is run again", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    await armFailure(page, /credit bureau/i, "outage");
    const application = await submitFor(page, "Maria Santos", "150,000", "24");

    await expect(status(page)).toHaveText("Referred for review");
    await expect(part(page, "decision-reasons")).toContainText(
      "R-BUREAU-UNAVAILABLE",
    );
    // No recommendation can be made on a decision made without a service.
    await expect(page.getByRole("link", { name: "Recommend" })).toHaveCount(0);

    await part(page, "run-decision").getByRole("button").click();
    await expect(status(page)).toHaveText("Approved automatically");
    await expect(part(page, "decision-score")).toHaveText("Score 742, grade A");
    await page.goto(application.path);
    // Both decisions are kept.
    await expect(part(page, "decision-row")).toHaveCount(2);
  });

  test("fails a booking safely when core banking times out, and a retry books it under the same account", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    const application = await submitFor(page, "Maria Santos", "150,000", "24");
    await signInAs(page, "marco");
    await takeAct(
      page,
      application,
      "Submit for booking",
      "Confirm and submit for booking",
    );
    const key = await part(page, "booking-key").innerText();

    await signInAs(page, "ella");
    await armFailure(page, /core banking/i, "timeout");
    await takeAct(page, application, "Check and book", "Confirm, check and book");

    await expect(status(page)).toHaveText("Booking failed");
    await expect(part(page, "booking-failure-what")).toHaveText(
      "Core banking did not answer. Lending has recorded no loan.",
    );
    await expect(part(page, "booking-failure")).toContainText("Simulated");
    await expect(part(page, "loan-account")).toHaveCount(0);
    await page.goto("/bookings");
    await expect(
      part(page, "booking-row").filter({ hasText: application.reference }),
    ).toContainText("Booking failed");

    // The same request again, with the same key.
    await takeAct(page, application, "Retry", "Confirm and retry");
    await expect(status(page)).toHaveText("Booked");
    await expect(part(page, "booking-key")).toHaveText(key);
    await expect(part(page, "booking")).toContainText("2 attempts");
    await expect(part(page, "booking-earlier-attempt")).toContainText(
      "An earlier attempt failed because core banking did not answer.",
    );
    await expect(part(page, "loan-account")).toHaveCount(1);
    await expect(part(page, "instalment-row")).toHaveCount(24);
    await expect(part(page, "disbursement")).toContainText("₱150,000.00");
  });

  test("fails a booking when the disbursement service is down, and the booking's maker may retry it", async ({
    page,
  }) => {
    await signInAs(page, "paolo");
    const application = await submitFor(page, "Maria Santos", "150,000", "24");
    await signInAs(page, "marco");
    await takeAct(
      page,
      application,
      "Submit for booking",
      "Confirm and submit for booking",
    );
    await signInAs(page, "ella");
    await armFailure(page, /disbursement/i, "outage");
    await takeAct(page, application, "Check and book", "Confirm, check and book");
    await expect(status(page)).toHaveText("Booking failed");
    await expect(part(page, "booking-failure-what")).toContainText(
      "The disbursement service did not answer.",
    );

    await signInAs(page, "marco");
    await takeAct(page, application, "Retry", "Confirm and retry");
    await expect(status(page)).toHaveText("Booked");
    await expect(part(page, "loan-account")).toHaveCount(1);
  });
});
