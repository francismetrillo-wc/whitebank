// @vitest-environment jsdom
// @ts-check
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyScreen,
  dashboardScreen,
  notificationsScreen,
  offerScreen,
  problemBox,
  receivedScreen,
  simulationScreen,
  statementsScreen,
} from "../src/views.js";

/**
 * The screens, as they are drawn.
 *
 * Spec: openspec/specs/simulated-borrower-app.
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

  const ALL_CONSENTS = {
    consentCreditBureau: true,
    consentDataProcessing: true,
    consentTerms: true,
  };
  const waits = () =>
    document.querySelector('[data-testid="apply-waits"]')?.textContent;
  const tick = (/** @type {string} */ name, checked = true) => {
    const box = /** @type {HTMLInputElement} */ (
      document.querySelector(`input[name="${name}"]`)
    );
    box.checked = checked;
    box.dispatchEvent(new Event("change"));
    return box;
  };

  /** Spec: simulated-borrower-app, "What Apply waits for". */
  it("cannot be sent until an amount, a tenor and the three consents are chosen, and says what it waits for", () => {
    draw(applyScreen(screen()));
    expect(button().disabled).toBe(true);
    expect(waits()).toBe(
      "To apply, choose an amount, choose how long and tick the three consents.",
    );

    draw(applyScreen(screen({ chosen: { requestedAmountCentavos: 15_000_000 } })));
    expect(button().disabled).toBe(true);
    expect(waits()).toBe("To apply, choose how long and tick the three consents.");

    // An amount and a tenor are no longer enough.
    draw(
      applyScreen(
        screen({
          chosen: { requestedAmountCentavos: 15_000_000, requestedTenorMonths: 24 },
        }),
      ),
    );
    expect(button().disabled).toBe(true);
    expect(waits()).toBe("To apply, tick the three consents.");

    draw(
      applyScreen(
        screen({
          chosen: {
            requestedAmountCentavos: 15_000_000,
            requestedTenorMonths: 24,
            ...ALL_CONSENTS,
          },
        }),
      ),
    );
    expect(button().disabled).toBe(false);
    expect(waits()).toBe("");
  });

  /** Spec: simulated-borrower-app, "Apply waits for the three consents". */
  it("offers Apply as the third consent is ticked, and takes it back when one is unticked, without drawing the screen again", () => {
    const given = screen({
      chosen: { requestedAmountCentavos: 15_000_000, requestedTenorMonths: 24 },
    });
    draw(applyScreen(given));
    const drawn = button();

    tick("consentCreditBureau");
    tick("consentDataProcessing");
    expect(button().disabled).toBe(true);
    expect(waits()).toBe("To apply, tick the remaining consent.");

    const last = tick("consentTerms");
    expect(button().disabled).toBe(false);
    expect(waits()).toBe("");

    tick("consentDataProcessing", false);
    expect(button().disabled).toBe(true);
    expect(waits()).toBe("To apply, tick the remaining consent.");

    // The same button and the same box: nothing was drawn again, so the
    // box that was ticked keeps the keyboard.
    expect(button()).toBe(drawn);
    expect(document.querySelector('input[name="consentTerms"]')).toBe(last);
    expect(given.onChange).not.toHaveBeenCalled();
    expect(given.onApply).not.toHaveBeenCalled();
  });

  it("names the sentence as the button's description, and keeps it where a change is read out", () => {
    draw(applyScreen(screen()));

    const said = document.querySelector('[data-testid="apply-waits"]');
    expect(button().getAttribute("aria-describedby")).toBe(said?.id);
    expect(said?.id).toMatch(/^\S+$/);
    expect(said?.getAttribute("aria-live")).toBe("polite");
  });

  it("does not send a form that is submitted while Apply waits, by whatever means", () => {
    const given = screen({
      chosen: { requestedAmountCentavos: 15_000_000, requestedTenorMonths: 24 },
    });
    draw(applyScreen(given));

    document
      .querySelector('[data-testid="apply-form"]')
      ?.dispatchEvent(new Event("submit", { cancelable: true }));

    expect(given.onApply).not.toHaveBeenCalled();
  });

  it("does not offer Apply while a request is on its way, even as a consent is ticked", () => {
    const given = screen({
      sending: true,
      chosen: {
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
        consentCreditBureau: true,
        consentDataProcessing: true,
      },
    });
    draw(applyScreen(given));

    tick("consentTerms");

    expect(button().disabled).toBe(true);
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
      chosen: {
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
        ...ALL_CONSENTS,
      },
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

describe("the offer screen", () => {
  const offer = (/** @type {Record<string, unknown>} */ overrides = {}) => ({
    state: "AWAITING_BORROWER",
    amountCentavos: 15_000_000,
    tenorMonths: 24,
    monthlyRateBp: 120,
    cost: {
      interestCentavos: 4_320_000,
      totalRepayableCentavos: 19_320_000,
      instalments: 24,
      regularInstalmentCentavos: 805_000,
      lastInstalmentCentavos: 805_000,
    },
    receivingAccount: { accountReference: "SAV-10004821" },
    agreement: {
      envelopeReference: "ENV-000001",
      signerName: "Maria Santos",
      signatureReference: null,
      signedAt: null,
    },
    preparedAt: "2026-12-01T02:00:01.000Z",
    acceptedAt: null,
    ...overrides,
  });
  const screen = (/** @type {Record<string, any>} */ overrides = {}) => ({
    application: application({ borrowerStatus: "OFFER_READY", offer: offer() }),
    customerName: "Maria Santos",
    sending: false,
    failure: undefined,
    onAccept: vi.fn(),
    ...overrides,
  });
  const button = () =>
    /** @type {HTMLButtonElement | null} */ (
      document.querySelector('[data-testid="accept-button"]')
    );

  it("Maria Santos's offer, already filled in: her name, the terms, the instalments, the total, her account and her name as signature, with nothing to type", () => {
    const body = draw(offerScreen(screen()));

    expect(text("offer-borrower")).toBe("Maria Santos");
    expect(text("offer-amount")).toBe("₱150,000.00");
    expect(text("offer-tenor")).toBe("24 months");
    expect(text("offer-rate")).toBe("1.20% a month");
    expect(text("offer-instalments")).toBe("24 instalments of ₱8,050.00");
    expect(text("offer-total")).toBe("₱193,200.00");
    expect(text("offer-account")).toBe("Savings account ending 4821");
    expect(text("offer-signature")).toBe("Maria Santos");
    expect(body.querySelectorAll("input, textarea, select")).toHaveLength(0);
    expect(button()?.textContent).toBe("Accept and sign");
    expect(text("offer-signed")).toBeNull();
  });

  it("Joel Reyes's counter-offer names the last instalment that differs", () => {
    draw(
      offerScreen(
        screen({
          customerName: "Joel Reyes",
          application: application({
            borrowerStatus: "OFFER_READY",
            requestedAmountCentavos: 20_000_000,
            offer: offer({
              amountCentavos: 12_000_000,
              tenorMonths: 36,
              monthlyRateBp: 160,
              cost: {
                interestCentavos: 6_912_000,
                totalRepayableCentavos: 18_912_000,
                instalments: 36,
                regularInstalmentCentavos: 525_333,
                lastInstalmentCentavos: 525_345,
              },
              receivingAccount: { accountReference: "SAV-10007356" },
              agreement: { signerName: "Joel Reyes", signedAt: null },
            }),
          }),
        }),
      ),
    );

    expect(text("offer-amount")).toBe("₱120,000.00");
    expect(text("offer-rate")).toBe("1.60% a month");
    expect(text("offer-instalments")).toBe(
      "35 instalments of ₱5,253.33 and a last one of ₱5,253.45",
    );
    expect(text("offer-total")).toBe("₱189,120.00");
    expect(text("offer-account")).toBe("Savings account ending 7356");
  });

  it("pressing Accept and sign accepts once, and cannot be pressed while a signing is on its way", () => {
    const given = screen();
    draw(offerScreen(given));
    button()?.click();
    expect(given.onAccept).toHaveBeenCalledTimes(1);

    draw(offerScreen({ ...given, sending: true }));
    expect(button()?.disabled).toBe(true);
    expect(button()?.textContent).toBe("Signing…");
  });

  it("once signed: says when, and offers nothing more to press", () => {
    draw(
      offerScreen(
        screen({
          application: application({
            borrowerStatus: "SIGNED",
            offer: offer({
              state: "ACCEPTED",
              acceptedAt: "2026-12-01T02:06:00.000Z",
              agreement: {
                signerName: "Maria Santos",
                signatureReference: "SIG-000001",
                signedAt: "2026-12-01T02:05:00.000Z",
              },
            }),
          }),
        }),
      ),
    );

    expect(document.querySelector("h1")?.textContent).toBe("Your signed offer");
    expect(text("offer-signed")).toBe("Signed 1 Dec 2026, 10:05 AM");
    expect(button()).toBeNull();
  });

  it("a failed signing is shown on the screen, and the offer is still there to try again", () => {
    draw(
      offerScreen(
        screen({ failure: { status: 503, body: { service: "e-signature service" } } }),
      ),
    );

    expect(text("problem-title")).toBe(
      "The e-signature service is unavailable (503)",
    );
    expect(button()?.disabled).toBe(false);
  });
});

describe("the dashboard, with more than one application", () => {
  const offered = (/** @type {Record<string, unknown>} */ overrides = {}) =>
    application({
      borrowerStatus: "OFFER_READY",
      offer: { amountCentavos: 15_000_000, tenorMonths: 24 },
      ...overrides,
    });
  const dashboard = (/** @type {any[]} */ applications) =>
    dashboardScreen({
      customer: MARIA,
      account: firstAccount,
      applications,
      notifications: [],
    });

  it("an earlier application whose offer still waits can be opened: it is listed under the newest, with its own link", () => {
    draw(
      dashboard([
        offered({ id: "id-3", reference: "APP-000003" }),
        offered({ id: "id-2", reference: "APP-000002" }),
        application({ id: "id-1", reference: "APP-000001", borrowerStatus: "RELEASED" }),
      ]),
    );

    expect(text("application-reference")).toBe("APP-000003");
    const others = [...document.querySelectorAll('[data-testid="other-offer"]')];
    expect(others).toHaveLength(1);
    expect(text("other-offer-reference")).toBe("APP-000002");
    expect(others[0].textContent).toContain("₱150,000.00 over 24 months");
    expect(
      document
        .querySelector('[data-testid="other-offer-link"]')
        ?.getAttribute("href"),
    ).toBe("#/offer/id-2");
    expect(document.querySelector("h3")?.textContent).toBe(
      "Another offer is waiting for you",
    );
  });

  it("says how many when more than one waits, and nothing when none does", () => {
    draw(
      dashboard([
        application({ id: "id-4", reference: "APP-000004" }),
        offered({ id: "id-3", reference: "APP-000003" }),
        offered({ id: "id-2", reference: "APP-000002" }),
      ]),
    );
    expect(document.querySelector("h3")?.textContent).toBe(
      "2 other offers are waiting for you",
    );

    draw(dashboard([offered({ id: "id-2" }), application({ id: "id-1" })]));
    expect(document.querySelector('[data-testid="other-offers"]')).toBeNull();
  });
});

describe("the dashboard, with a counter-offer", () => {
  it("shows what was offered, and beside it what was asked for, so that neither is taken for the other", () => {
    draw(
      dashboardScreen({
        customer: MARIA,
        account: firstAccount,
        applications: [
          application({
            borrowerStatus: "RELEASED",
            requestedAmountCentavos: 20_000_000,
            requestedTenorMonths: 36,
            offer: { amountCentavos: 12_000_000, tenorMonths: 36 },
          }),
        ],
        notifications: [],
      }),
    );

    expect(text("application-terms")).toBe("₱120,000.00 over 36 months");
    expect(text("application-asked")).toBe(
      "You asked for ₱200,000.00 over 36 months.",
    );
  });

  it("says nothing more when the offer is for what was asked, or when there is no offer yet", () => {
    draw(
      dashboardScreen({
        customer: MARIA,
        account: firstAccount,
        applications: [
          application({
            borrowerStatus: "OFFER_READY",
            offer: { amountCentavos: 15_000_000, tenorMonths: 24 },
          }),
        ],
        notifications: [],
      }),
    );
    expect(text("application-terms")).toBe("₱150,000.00 over 24 months");
    expect(document.querySelector('[data-testid="application-asked"]')).toBeNull();
  });
});

describe("the dashboard, with a loan", () => {
  const loan = {
    accountReference: "LN-000001",
    principalCentavos: 15_000_000,
    instalments: 24,
    firstDueDate: "2027-01-01",
    regularInstalmentCentavos: 805_000,
    lastInstalmentCentavos: 805_000,
    totalRepayableCentavos: 19_320_000,
    release: {
      amountCentavos: 15_000_000,
      receivingAccountReference: "SAV-10004821",
      releasedAt: "2026-12-01T03:00:00.000Z",
    },
  };
  const booked = () =>
    dashboardScreen({
      customer: MARIA,
      account: {
        accountReference: "SAV-10004821",
        balanceCentavos: 19_235_075,
        transactions: [
          { description: "Loan proceeds", amountCentavos: 15_000_000 },
        ],
      },
      applications: [
        application({ borrowerStatus: "RELEASED", offer: { state: "x" }, loan }),
      ],
      notifications: [],
    });

  it("Maria Santos's booked loan: the balance, the loan proceeds, and My loan with its account, amount, instalments, first due date and total", () => {
    draw(booked());

    expect(text("account-balance")).toBe("₱192,350.75");
    expect(
      document.querySelector('[data-testid="transaction"]')?.textContent,
    ).toBe("Loan proceeds+₱150,000.00");
    expect(text("application-status")).toBe("Released");
    expect(text("loan-account")).toBe("LN-000001");
    expect(text("loan-amount")).toBe("₱150,000.00");
    expect(text("loan-instalments")).toBe("24 instalments of ₱8,050.00");
    expect(text("loan-first-due")).toBe("1 January 2027");
    expect(text("loan-total")).toBe("₱193,200.00");
  });

  it("a loan whose last instalment differs says so", () => {
    draw(
      dashboardScreen({
        customer: MARIA,
        account: firstAccount,
        applications: [
          application({
            borrowerStatus: "RELEASED",
            loan: {
              ...loan,
              principalCentavos: 12_000_000,
              instalments: 36,
              regularInstalmentCentavos: 525_333,
              lastInstalmentCentavos: 525_345,
              totalRepayableCentavos: 18_912_000,
            },
          }),
        ],
        notifications: [],
      }),
    );

    expect(text("loan-instalments")).toBe(
      "35 instalments of ₱5,253.33 and a last one of ₱5,253.45",
    );
  });

  it("no My loan while nothing is booked, and the latest booked loan when a newer application has none", () => {
    draw(
      dashboardScreen({
        customer: MARIA,
        account: firstAccount,
        applications: [application({ loan: null })],
        notifications: [],
      }),
    );
    expect(document.querySelector('[data-testid="loan-card"]')).toBeNull();

    draw(
      dashboardScreen({
        customer: MARIA,
        account: firstAccount,
        applications: [
          application({ reference: "APP-000002", loan: null }),
          application({ borrowerStatus: "RELEASED", loan }),
        ],
        notifications: [],
      }),
    );
    expect(text("application-reference")).toBe("APP-000002");
    expect(text("loan-account")).toBe("LN-000001");
  });
});

describe("the dashboard, with an offer", () => {
  it("offers to view the offer when one is ready, and the signed offer afterwards; and nothing while there is none", () => {
    const withOffer = (/** @type {string} */ borrowerStatus) =>
      dashboardScreen({
        customer: MARIA,
        account: firstAccount,
        applications: [application({ borrowerStatus, offer: { state: "x" } })],
        notifications: [],
      });

    draw(withOffer("OFFER_READY"));
    const link = document.querySelector('[data-testid="offer-link"]');
    expect(link?.textContent).toBe("View your offer");
    expect(link?.getAttribute("href")).toBe(
      "#/offer/6f1c2e0a-0000-4000-8000-000000000001",
    );

    draw(withOffer("SIGNED"));
    expect(text("offer-link")).toBe("View your signed offer");

    draw(
      dashboardScreen({
        customer: MARIA,
        account: firstAccount,
        applications: [application({ offer: null })],
        notifications: [],
      }),
    );
    expect(text("offer-link")).toBeNull();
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

describe("the dashboard card and bank statements", () => {
  const card = (/** @type {Record<string, unknown>} */ overrides) =>
    draw(
      dashboardScreen({
        customer: { customerReference: "CUS-0002", fullName: "Joel Reyes" },
        account: { ...firstAccount, accountReference: "SAV-10007356" },
        applications: [application(overrides)],
        notifications: [],
      }),
    );

  it("when statements are needed: says so, for the application, with the way to give them", () => {
    card({
      borrowerStatus: "STATEMENTS_NEEDED",
      statements: { months: 3, requestedAt: "2026-12-01T03:00:00.000Z", receivedAt: null },
    });

    expect(text("application-status")).toBe("Bank statements needed");
    expect(text("statements-needed-text")).toBe(
      "WhiteBank needs the last 3 months of bank statements for APP-000001.",
    );
    const link = document.querySelector('[data-testid="statements-link"]');
    expect(link?.textContent).toBe("Give bank statements");
    expect(link?.getAttribute("href")).toBe(
      "#/statements/6f1c2e0a-0000-4000-8000-000000000001",
    );
    expect(text("statements-received")).toBeNull();
  });

  it("when they were received: says so and when, and offers nothing to give", () => {
    card({
      borrowerStatus: "RECEIVED",
      statements: {
        months: 3,
        requestedAt: "2026-12-01T03:00:00.000Z",
        receivedAt: "2026-12-01T04:00:00.000Z",
      },
    });

    expect(text("statements-received")).toBe(
      "Bank statements received 1 Dec 2026, 12:00 PM.",
    );
    expect(text("statements-link")).toBeNull();
  });

  it("with no statements either way: nothing of them", () => {
    card({ statements: null });

    expect(text("statements-link")).toBeNull();
    expect(text("statements-received")).toBeNull();
    expect(text("statements-needed-text")).toBeNull();
  });
});

describe("the statements screen", () => {
  const needing = application({
    borrowerStatus: "STATEMENTS_NEEDED",
    statements: { months: 3, requestedAt: "2026-12-01T03:00:00.000Z", receivedAt: null },
  });
  const screen = (/** @type {Record<string, any>} */ overrides = {}) => ({
    application: needing,
    account: { accountReference: "SAV-10007356" },
    sending: false,
    done: false,
    failure: undefined,
    onUpload: vi.fn(),
    ...overrides,
  });
  const upload = () =>
    /** @type {HTMLButtonElement | null} */ (
      document.querySelector('[data-testid="upload-statements"]')
    );

  it("names the application and the savings account ending 7356, and says no file is uploaded or kept", () => {
    const body = draw(statementsScreen(screen()));

    expect(body.querySelector("h1")?.textContent).toBe("Your bank statements");
    expect(text("statements-reference")).toBe("Application APP-000001");
    expect(text("statements-account")).toBe(
      "We will read your last 3 months of statements from your savings account ending 7356.",
    );
    expect(text("statements-note")).toBe(
      "This page stands in for the upload. The statements are read from the bank's own records of that account. No file is uploaded or kept.",
    );
    expect(upload()?.textContent).toBe("Upload statements");
    expect(upload()?.disabled).toBe(false);
    const cancel = document.querySelector('[data-testid="cancel-statements"]');
    expect(cancel?.textContent).toBe("Cancel");
    expect(cancel?.getAttribute("href")).toBe("#/");
    expect(text("problem")).toBeNull();
  });

  it("pressing the button asks to upload", () => {
    const onUpload = vi.fn();
    draw(statementsScreen(screen({ onUpload })));
    upload()?.click();
    expect(onUpload).toHaveBeenCalledTimes(1);
  });

  it("while sending the button is disabled and reads 'Sending…'", () => {
    draw(statementsScreen(screen({ sending: true })));

    expect(upload()?.textContent).toBe("Sending…");
    expect(upload()?.disabled).toBe(true);
  });

  it("a failure is shown in the problem box, and the button is there to press again", () => {
    draw(
      statementsScreen(
        screen({ failure: { status: 504, body: { service: "loan service" } } }),
      ),
    );

    expect(text("problem-title")).toBe("The loan service did not answer (504)");
    expect(upload()?.disabled).toBe(false);
  });

  it("once lending has them: 'Statements received', with the way home and no upload", () => {
    const body = draw(
      statementsScreen(
        screen({ done: true, application: { ...needing, borrowerStatus: "RECEIVED" } }),
      ),
    );

    expect(body.querySelector("h1")?.textContent).toBe("Statements received");
    expect(text("statements-done")).toContain("Statements received");
    expect(text("statements-reference")).toBe("APP-000001");
    expect(text("back-home")).toBe("Back to home");
    expect(upload()).toBeNull();
  });

  it("an application that needs none says so, offers the way home, and never the upload", () => {
    draw(statementsScreen(screen({ application: application() })));

    expect(text("statements-not-needed")).toBe(
      "No bank statements are needed for this application.",
    );
    expect(text("back-home")).toBe("Back to home");
    expect(upload()).toBeNull();
  });
});
