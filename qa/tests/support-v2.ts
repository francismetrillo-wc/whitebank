import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { type Captured, field, part, signInAs } from "./support";

/**
 * Where edition 2.0 lives (ADR-005). Defaults match docker-compose.yml.
 * The staff console of edition 2.0 is each test's base address.
 */
export const appUrl = process.env.QA_APP_URL ?? "http://localhost:4002";
export const loanServiceUrl =
  process.env.QA_LOAN_SERVICE_URL ?? "http://localhost:4003";
export const customerProfileUrl =
  process.env.QA_CUSTOMER_PROFILE_URL ?? "http://localhost:4004";
export const eSignatureUrl =
  process.env.QA_ESIGNATURE_URL ?? "http://localhost:4006";

/** The seeded customers, by the first name the specs use. */
export const CUSTOMERS = {
  maria: { reference: "CUS-0001", name: "Maria Santos", applicant: "Maria Santos" },
  joel: { reference: "CUS-0002", name: "Joel Reyes", applicant: "Joel Reyes" },
  ramon: { reference: "CUS-0003", name: "Ramon Cruz", applicant: "Ramon Cruz" },
  nico: { reference: "CUS-0004", name: "Nico Villareal", applicant: "Nico Villareal" },
  rafael: { reference: "CUS-0005", name: "Rafael Gomez", applicant: "Rafael Gomez" },
} as const;
export type Customer = keyof typeof CUSTOMERS;

/** An element of the borrower's page, by its test id. */
export const inApp = (page: Page, testId: string) => page.getByTestId(testId);

/** As the page writes an amount: ₱150,000.00, from whole centavos. */
export function pesos(centavos: number): string {
  const whole = Math.trunc(centavos / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `₱${whole}.${String(centavos % 100).padStart(2, "0")}`;
}

/**
 * Sets every simulated service the page can reach back to answering
 * normally. A failure a test left set would be used up by whichever test
 * came next, and fail it for a reason that is not its own.
 */
export async function nothingSet(request: APIRequestContext): Promise<void> {
  for (const service of ["loan-service", "customer-profile", "e-signature"]) {
    const response = await request.put(
      `${loanServiceUrl}/simulation/${service}`,
      { data: { nextCall: "OK" } },
    );
    expect(response.status(), `setting ${service} back`).toBe(200);
  }
}

/** Opens the borrower's page, signed in as a seeded customer. */
export async function openApp(page: Page, who: Customer = "maria"): Promise<void> {
  await page.goto(appUrl);
  await expect(inApp(page, "greeting")).toBeVisible();
  if (who !== "maria") {
    await inApp(page, "signed-in-as").selectOption(CUSTOMERS[who].reference);
  }
  await expect(inApp(page, "greeting")).toHaveText(
    `Good day, ${CUSTOMERS[who].name.split(" ")[0]}`,
  );
}

/** Fills in the Apply screen. The key of this visit is made as it opens. */
export async function fillApply(
  page: Page,
  amount: string,
  tenor: string,
  consents = true,
): Promise<void> {
  await inApp(page, "apply-link").click();
  await expect(inApp(page, "apply-form")).toBeVisible();
  // Each choice is a radio button drawn as a chip: the button itself lies,
  // unseen, over its label, so a press on the chip is a press on it.
  await inApp(page, "amounts")
    .getByRole("radio", { name: amount, exact: true })
    .check();
  await inApp(page, "tenors")
    .getByRole("radio", { name: tenor, exact: true })
    .check();
  if (consents) {
    for (const box of await inApp(page, "consents").getByRole("checkbox").all()) {
      await box.check();
    }
  }
}

/** Applies, and returns the reference the page shows once lending has it. */
export async function applyInApp(
  page: Page,
  amount: string,
  tenor: string,
): Promise<string> {
  await fillApply(page, amount, tenor);
  await inApp(page, "apply-button").click();
  await expect(inApp(page, "received")).toBeVisible();
  const reference = await inApp(page, "received-reference").innerText();
  expect(reference).toMatch(/^APP-\d{6}$/);
  return reference;
}

/** Sets a simulated service to fail its next call, on the simulation screen. */
export async function setFailure(
  page: Page,
  service: "Loan service" | "Customer profile service" | "E-signature service",
  how: "outage" | "timeout",
): Promise<void> {
  await inApp(page, "nav-simulation").click();
  const card = inApp(page, "simulated-service").filter({ hasText: service });
  await card
    .getByRole("button", { name: `Fail the next call: ${how}` })
    .click();
  await expect(card.getByTestId("next-call")).toContainText(
    how === "outage" ? "outage (503)" : "timeout",
  );
}

/**
 * The references of an applicant's newest applications in the staff
 * console of edition 2.0, newest first, as the loan officer. Leaves the
 * loan officer signed in.
 *
 * Not a count: the list shows the newest 200 applications of all, so in a
 * system that has been used for long a count stops rising when one more
 * is made. The newest references always tell whether one was.
 */
export async function newestInConsole(
  page: Page,
  applicant: string,
  howMany = 2,
): Promise<string[]> {
  await signInAs(page, "paolo");
  await page.goto("/applications");
  await expect(page.getByRole("heading", { name: "Applications" })).toBeVisible();
  const references = await part(page, "application-row")
    .filter({ hasText: applicant })
    .getByRole("link", { name: /^APP-\d{6}$/ })
    .allInnerTexts();
  return references.slice(0, howMany);
}

/** What the customer profile service holds for a customer, asked directly. */
export async function profileOf(
  request: APIRequestContext,
  who: Customer,
): Promise<Profile> {
  const response = await request.get(
    `${customerProfileUrl}/customers/${CUSTOMERS[who].reference}`,
  );
  expect(response.status()).toBe(200);
  return (await response.json()) as Profile;
}

/** A customer as the customer profile service holds one. */
export interface Profile {
  account: {
    accountReference: string;
    balanceCentavos: number;
    /** The latest twenty, newest first. */
    transactions: {
      reference: string;
      description: string;
      amountCentavos: number;
    }[];
  };
}

/** A calendar date as the borrower's page writes it: 2027-01-01 is "1 January 2027". */
export function dayText(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  return `${day} ${months[month - 1]} ${year}`;
}

/** An application as the loan microservice gives it to the page. */
export interface BorrowersApplication {
  id: string;
  reference: string;
  borrowerStatus: string;
  offer: {
    state: string;
    agreement: { envelopeReference: string };
  } | null;
  loan: {
    accountReference: string;
    firstDueDate: string;
  } | null;
}

/** A customer's applications, newest first, asked of the loan microservice. */
export async function borrowersApplications(
  request: APIRequestContext,
  who: Customer,
): Promise<BorrowersApplication[]> {
  const response = await request.get(
    `${loanServiceUrl}/customers/${CUSTOMERS[who].reference}/dashboard`,
  );
  expect(response.status()).toBe(200);
  const { applications } = (await response.json()) as {
    applications: BorrowersApplication[];
  };
  return applications;
}

/** One of a customer's applications, by its reference. */
export async function borrowersApplication(
  request: APIRequestContext,
  who: Customer,
  reference: string,
): Promise<BorrowersApplication> {
  const found = (await borrowersApplications(request, who)).find(
    (one) => one.reference === reference,
  );
  expect(found, `${reference} among ${who}'s applications`).toBeTruthy();
  return found!;
}

/**
 * Sets the e-signature service to fail its next call, without a screen:
 * for a failure that lending, not the borrower, is to meet.
 */
export async function failESignatureOnce(
  request: APIRequestContext,
  how: "OUTAGE" | "TIMEOUT",
): Promise<void> {
  const response = await request.put(
    `${loanServiceUrl}/simulation/e-signature`,
    { data: { nextCall: how } },
  );
  expect(response.status()).toBe(200);
}

/**
 * Opens an application in the staff console of edition 2.0, by its
 * reference, as whoever is signed in, from the list their role has: the
 * applications, or, for loan operations and the supervisor, the bookings.
 */
export async function openInConsole(
  page: Page,
  reference: string,
  list: "applications" | "bookings" = "applications",
): Promise<Captured> {
  await page.goto(`/${list}`);
  await part(page, list === "bookings" ? "booking-row" : "application-row")
    .filter({ hasText: reference })
    .getByRole("link", { name: reference })
    .click();
  await page.waitForURL(/\/applications\/[0-9a-f-]{36}$/);
  await expect(part(page, "application-reference")).toHaveText(reference);
  return { path: new URL(page.url()).pathname, reference };
}

/** On the dashboard of the borrower's page: opens the latest application's offer. */
export async function openOffer(page: Page): Promise<void> {
  await inApp(page, "offer-link").click();
  await expect(inApp(page, "offer")).toBeVisible();
}

/**
 * As the loan officer on the screen: recommends approval of a referred
 * application at other terms than the system's, with the reason they need.
 */
export async function recommendAt(
  page: Page,
  application: Captured,
  amount: string,
  tenor: string,
): Promise<void> {
  await page.goto(application.path);
  await page.getByRole("link", { name: "Recommend" }).click();
  await field(page, "Amount (₱)").fill(amount);
  await field(page, "Tenor (months)").fill(tenor);
  await field(page, "Reason").selectOption("RV-INCOME-VERIFIED");
  await field(page, "Rationale").fill(
    "Six months of payslips show a steady income.",
  );
  await page.getByRole("button", { name: "Send the recommendation" }).click();
  await page.waitForURL((url) => url.pathname === application.path);
}

/**
 * As the loan officer on the screen: recommends approval of a referred
 * application at the system's own terms, which need no reason, or at other
 * terms with the reason they need.
 */
export async function recommendTerms(
  page: Page,
  application: Captured,
  amount: string,
  tenor: string,
  reason?: { code: string; rationale: string },
): Promise<void> {
  await page.goto(application.path);
  await page.getByRole("link", { name: "Recommend" }).click();
  await field(page, "Amount (₱)").fill(amount);
  await field(page, "Tenor (months)").fill(tenor);
  if (reason) {
    await field(page, "Reason").selectOption(reason.code);
    await field(page, "Rationale").fill(reason.rationale);
  }
  await page.getByRole("button", { name: "Send the recommendation" }).click();
  await page.waitForURL((url) => url.pathname === application.path);
}

/** The borrower, on their page: opens the offer of their latest application, accepts and signs. */
export async function signOfferInApp(page: Page, who: Customer): Promise<void> {
  await openApp(page, who);
  await expect(inApp(page, "application-status")).toHaveText("Offer ready");
  await openOffer(page);
  await inApp(page, "accept-button").click();
  await expect(inApp(page, "offer-signed")).toContainText("Signed ");
}

/** Sets one of the outside services to fail its next call, with no screen. */
export async function failOutsideOnce(
  request: APIRequestContext,
  service: "customer-profile" | "e-signature",
  how: "OUTAGE" | "TIMEOUT",
): Promise<void> {
  const response = await request.put(
    `${loanServiceUrl}/simulation/${service}`,
    { data: { nextCall: how } },
  );
  expect(response.status()).toBe(200);
}
