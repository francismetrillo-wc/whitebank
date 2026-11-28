// @vitest-environment jsdom
// @ts-check
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyScreen,
  dashboardScreen,
  notificationsScreen,
  problemBox,
  receivedScreen,
  simulationScreen,
} from "../src/views.js";

/**
 * The screens, as they are drawn.
 *
 * Spec: openspec/changes/add-borrower-journey/specs/simulated-borrower-app.
 */
afterEach(() => {
  document.body.replaceChildren();
});

/** Draws a screen into the document. */
const draw = (/** @type {(Node | null)[]} */ parts) => {
  document.body.replaceChildren(.../** @type {Node[]} */ (parts.filter(Boolean)));
  return document.body;
};
const text = (/** @type {string} */ testId) =>
  document.querySelector(`[data-testid="${testId}"]`)?.textContent ?? null;
const all = (/** @type {string} */ testId) => [
  ...document.querySelectorAll(`[data-testid="${testId}"]`),
];

const MARIA = { customerReference: "CUS-0001", fullName: "Maria Santos" };
const firstAccount = {
  accountReference: "SAV-10004821",
  kind: "SAVINGS",
  balanceCentavos: 4_235_075,
  transactions: [],
};
const application = (/** @type {Record<string, unknown>} */ overrides = {}) => ({
  id: "6f1c2e0a-0000-4000-8000-000000000001",
  reference: "APP-000001",
  channel: "WHITEBANK_APP",
  borrowerStatus: "RECEIVED",
  requestedAmountCentavos: 15_000_000,
  requestedTenorMonths: 24,
  submittedAt: "2026-12-01T02:00:00.000Z",
  ...overrides,
});

describe("the dashboard", () => {
  it("before Maria Santos applies: her savings account with ₱42,350.75, no loan application, and the way to apply", () => {
    draw(
      dashboardScreen({
        customer: MARIA,
        account: firstAccount,
        applications: [],
        notifications: [],
      }),
    );

    expect(text("greeting")).toBe("Good day, Maria");
    expect(text("account-name")).toBe("Savings account ending 4821");
    expect(text("account-balance")).toBe("₱42,350.75");
    expect(text("no-transactions")).toBe("No transactions yet.");
    expect(text("no-application")).toBe("You have no loan application.");
    expect(text("application-reference")).toBeNull();
    const apply = document.querySelector('[data-testid="apply-link"]');
    expect(apply?.textContent).toBe("Apply for a personal loan");
    expect(apply?.getAttribute("href")).toBe("#/apply");
  });

  it("shows the latest application, what was asked for, and where it stands", () => {
    draw(
      dashboardScreen({
        customer: MARIA,
        account: firstAccount,
        applications: [
          application({ reference: "APP-000002", borrowerStatus: "OFFER_READY" }),
          application(),
        ],
        notifications: [],
      }),
    );

    expect(text("application-reference")).toBe("APP-000002");
    expect(text("application-status")).toBe("Offer ready");
    expect(text("application-terms")).toBe("₱150,000.00 over 24 months");
    expect(text("no-application")).toBeNull();
  });

  it.each([
    ["RECEIVED", "Received"],
    ["SIGNED", "Signed"],
    ["RELEASED", "Released"],
  ])("an application that is %s reads %s", (borrowerStatus, words) => {
    draw(
      dashboardScreen({
        customer: MARIA,
        account: firstAccount,
        applications: [application({ borrowerStatus })],
        notifications: [],
      }),
    );

    expect(text("application-status")).toBe(words);
  });

  it("an application that was not approved says so, with no reason, score or code", () => {
    const body = draw(
      dashboardScreen({
        customer: { customerReference: "CUS-0003", fullName: "Ramon Cruz" },
        account: firstAccount,
        applications: [application({ borrowerStatus: "NOT_APPROVED" })],
        notifications: [],
      }),
    );

    expect(text("application-status")).toBe("Not approved");
    expect(body.textContent).not.toMatch(/score|reason|K-|R-|sanction|because/i);
  });

  it("lists the account's latest transactions, each with what it was and its amount", () => {
    draw(
      dashboardScreen({
        customer: MARIA,
        account: {
          ...firstAccount,
          balanceCentavos: 19_235_075,
          transactions: [
            {
              reference: "TXN-000001",
              description: "Loan proceeds",
              amountCentavos: 15_000_000,
            },
          ],
        },
        applications: [],
        notifications: [],
      }),
    );

    expect(text("account-balance")).toBe("₱192,350.75");
    expect(all("transaction").map((one) => one.textContent)).toEqual([
      "Loan proceeds+₱150,000.00",
    ]);
  });

  it("puts what a service sent into the page as text, never as markup", () => {
    const body = draw(
      dashboardScreen({
        customer: { customerReference: "CUS-0001", fullName: "<img src=x onerror=alert(1)>" },
        account: {
          ...firstAccount,
          transactions: [
            { description: "<b>bold</b>", amountCentavos: 100 },
          ],
        },
        applications: [application({ reference: "<script>alert(1)</script>" })],
        notifications: [],
      }),
    );

    expect(body.querySelector("img, script, b")).toBeNull();
    expect(text("application-reference")).toBe("<script>alert(1)</script>");
  });
});

describe("the Apply screen", () => {
  const screen = (/** @type {Record<string, any>} */ overrides = {}) => ({
    chosen: {},
    sending: false,
    failure: undefined,
    onChange: vi.fn(),
    onApply: vi.fn(),
    ...overrides,
  });
  const button = () =>
    /** @type {HTMLButtonElement} */ (
      document.querySelector('[data-testid="apply-button"]')
    );

  it("offers the amounts, the tenors and the three consents, each a control with a name", () => {
    draw(applyScreen(screen()));

    const named = (/** @type {string} */ selector) =>
      [...document.querySelectorAll(selector)].map(
        (input) => input.closest("label")?.textContent,
      );
    expect(named('input[name="requestedAmountCentavos"]')).toEqual([
      "₱50,000",
      "₱150,000",
      "₱200,000",
      "₱400,000",
      "₱600,000",
    ]);
    expect(named('input[name="requestedTenorMonths"]')).toEqual([
      "12 months",
      "24 months",
      "36 months",
    ]);
    expect(document.querySelectorAll('input[type="checkbox"]')).toHaveLength(3);
  });

  it("cannot be sent until an amount and a tenor are chosen, and can be sent without a consent: that is lending's to refuse", () => {
    draw(applyScreen(screen()));
    expect(button().disabled).toBe(true);

    draw(applyScreen(screen({ chosen: { requestedAmountCentavos: 15_000_000 } })));
    expect(button().disabled).toBe(true);

    draw(
      applyScreen(
        screen({
          chosen: { requestedAmountCentavos: 15_000_000, requestedTenorMonths: 24 },
        }),
      ),
    );
    expect(button().disabled).toBe(false);
  });

  it("records a choice and a consent in what will be sent", () => {
    const given = screen();
    draw(applyScreen(given));

    const amount = /** @type {HTMLInputElement} */ (
      document.querySelector('input[name="requestedAmountCentavos"][value="15000000"]')
    );
    amount.checked = true;
    amount.dispatchEvent(new Event("change"));
    const consent = /** @type {HTMLInputElement} */ (
      document.querySelector('input[name="consentTerms"]')
    );
    consent.checked = true;
    consent.dispatchEvent(new Event("change"));

    expect(given.chosen).toEqual({
      requestedAmountCentavos: 15_000_000,
      consentTerms: true,
    });
    expect(given.onChange).toHaveBeenCalledTimes(1);
  });

  it("sends once when the form is submitted, and not while a request is on its way", () => {
    const given = screen({
      chosen: { requestedAmountCentavos: 15_000_000, requestedTenorMonths: 24 },
    });
    draw(applyScreen(given));
    document
      .querySelector('[data-testid="apply-form"]')
      ?.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(given.onApply).toHaveBeenCalledTimes(1);

    draw(applyScreen({ ...given, sending: true }));
    expect(button().disabled).toBe(true);
    expect(button().textContent).toBe("Sending…");
  });

  it("shows a refusal on the screen, as an alert, and keeps what was chosen", () => {
    draw(
      applyScreen(
        screen({
          chosen: { requestedAmountCentavos: 60_000_000, requestedTenorMonths: 24 },
          failure: {
            status: 422,
            body: {
              error: "The amount or the tenor is outside what this product allows.",
              errors: [{ messages: ["The amount must be at most ₱500,000.00."] }],
            },
          },
        }),
      ),
    );

    const problem = document.querySelector('[data-testid="problem"]');
    expect(problem?.getAttribute("role")).toBe("alert");
    expect(text("problem-title")).toBe(
      "The amount or the tenor is outside what this product allows.",
    );
    expect(problem?.textContent).toContain("₱500,000.00");
    expect(
      /** @type {HTMLInputElement} */ (
        document.querySelector('input[name="requestedAmountCentavos"][value="60000000"]')
      ).checked,
    ).toBe(true);
  });
});

describe("the other screens", () => {
  it("received: says so, with the reference, and not a word about the outcome", () => {
    const body = draw(receivedScreen(application()));

    expect(body.querySelector("h1")?.textContent).toBe("Application received");
    expect(text("received-reference")).toBe("APP-000001");
    expect(body.textContent).not.toMatch(/approv|declin|refer|score/i);
  });

  it("notifications: newest first as given, or that there are none", () => {
    draw(notificationsScreen([]));
    expect(text("no-notifications")).toBe("You have no notifications.");

    draw(
      notificationsScreen([
        {
          id: "b:received",
          kind: "RECEIVED",
          reference: "APP-000002",
          amountCentavos: 5_000_000,
          at: "2026-12-02T02:00:00.000Z",
        },
        {
          id: "a:received",
          kind: "RECEIVED",
          reference: "APP-000001",
          amountCentavos: 15_000_000,
          at: "2026-12-01T02:00:00.000Z",
        },
      ]),
    );
    expect(all("notification").map((one) => one.querySelector("span")?.textContent)).toEqual([
      "APP-000002, for ₱50,000.00.",
      "APP-000001, for ₱150,000.00.",
    ]);
  });

  it("simulation: each service with how it will answer, and the three things that can be set", () => {
    const onSet = vi.fn();
    draw(
      simulationScreen({
        services: [
          { id: "loan-service", label: "Loan service", nextCall: "OK" },
          { id: "customer-profile", label: "Customer profile service", nextCall: "OUTAGE" },
          { id: "e-signature", label: "E-signature service", nextCall: "TIMEOUT" },
        ],
        failure: undefined,
        onSet,
      }),
    );

    expect(all("next-call").map((one) => one.textContent)).toEqual([
      "Answers normally",
      "Next call: outage (503)",
      "Next call: timeout (no answer, 504)",
    ]);
    const profile = all("simulated-service")[1];
    const buttons = [...profile.querySelectorAll("button")];
    expect(buttons.map((one) => one.textContent)).toEqual([
      "Fail the next call: outage",
      "Fail the next call: timeout",
      "Answer normally",
    ]);
    buttons[1].click();
    expect(onSet).toHaveBeenCalledWith("customer-profile", "TIMEOUT");
    expect(document.body.textContent).not.toMatch(/fraud/i);
  });

  it("no problem box when nothing failed", () => {
    expect(problemBox(undefined)).toBeNull();
    expect(problemBox(null)?.textContent).toContain(
      "The loan service did not answer",
    );
  });
});
