// @ts-check
import { describe, expect, it } from "vitest";
import {
  AMOUNTS_CENTAVOS,
  anyFailureSet,
  applicationOf,
  applyWaitsFor,
  dateText,
  arrived,
  CONSENTS,
  failureWords,
  firstName,
  formatPesos,
  formatWhen,
  formatWholePesos,
  instalmentsText,
  lastFour,
  newKey,
  nextCallWords,
  notificationWords,
  otherOffersWaiting,
  rateText,
  statusSentence,
  termsOf,
  statusWords,
  TENORS_MONTHS,
  unseen,
} from "../src/logic.js";

/**
 * The page's own logic.
 *
 * Spec: openspec/specs/simulated-borrower-app.
 */
describe("amounts are shown exactly, from whole centavos", () => {
  it.each([
    [4_235_075, "₱42,350.75"],
    [15_000_000, "₱150,000.00"],
    [19_235_075, "₱192,350.75"],
    [812_040, "₱8,120.40"],
    [805_000, "₱8,050.00"],
    [525_333, "₱5,253.33"],
    [5, "₱0.05"],
    [0, "₱0.00"],
    [100_000_000_000, "₱1,000,000,000.00"],
    [-150, "-₱1.50"],
  ])("%i centavos is %s", (centavos, text) => {
    expect(formatPesos(centavos)).toBe(text);
  });

  it("an amount that is not a whole number of centavos is not shown as one", () => {
    expect(formatPesos(100.5)).toBe("₱-");
    expect(formatPesos(Number.NaN)).toBe("₱-");
    expect(formatPesos(2 ** 53)).toBe("₱-");
  });

  it("a choice is written without centavos when it has none", () => {
    expect(formatWholePesos(15_000_000)).toBe("₱150,000");
    expect(formatWholePesos(4_235_075)).toBe("₱42,350.75");
  });

  it("an account is shown by its last four characters", () => {
    expect(lastFour("SAV-10004821")).toBe("4821");
    expect(lastFour("SAV-10007356")).toBe("7356");
  });
});

describe("an offer's rate and instalments are written exactly", () => {
  it.each([
    [120, "1.20% a month"],
    [160, "1.60% a month"],
    [140, "1.40% a month"],
    [5, "0.05% a month"],
    [1000, "10.00% a month"],
    [0, "0.00% a month"],
  ])("%i basis points is %s", (basisPoints, text) => {
    expect(rateText(basisPoints)).toBe(text);
  });

  it("a rate that is not a whole number of basis points is not shown as one", () => {
    expect(rateText(1.5)).toBe("-");
    expect(rateText(-1)).toBe("-");
  });

  it("equal instalments are named once, and a last one that differs is named", () => {
    expect(
      instalmentsText({
        instalments: 24,
        regularInstalmentCentavos: 805_000,
        lastInstalmentCentavos: 805_000,
      }),
    ).toBe("24 instalments of ₱8,050.00");
    expect(
      instalmentsText({
        instalments: 36,
        regularInstalmentCentavos: 525_333,
        lastInstalmentCentavos: 525_345,
      }),
    ).toBe("35 instalments of ₱5,253.33 and a last one of ₱5,253.45");
  });
});

describe("the terms the dashboard shows for an application", () => {
  const asked = { requestedAmountCentavos: 20_000_000, requestedTenorMonths: 36 };

  it("are what was asked for while there is no offer", () => {
    expect(termsOf(asked)).toEqual({
      terms: "₱200,000.00 over 36 months",
      asked: null,
    });
    expect(termsOf({ ...asked, offer: null }).terms).toBe(
      "₱200,000.00 over 36 months",
    );
  });

  it("are what was offered once there is an offer, with what was asked for beside it when the two differ", () => {
    expect(
      termsOf({ ...asked, offer: { amountCentavos: 12_000_000, tenorMonths: 36 } }),
    ).toEqual({
      terms: "₱120,000.00 over 36 months",
      asked: "You asked for ₱200,000.00 over 36 months.",
    });
    // A tenor that differs is a difference too.
    expect(
      termsOf({ ...asked, offer: { amountCentavos: 20_000_000, tenorMonths: 24 } })
        .asked,
    ).toBe("You asked for ₱200,000.00 over 36 months.");
  });

  it("say nothing more when the offer is for what was asked", () => {
    expect(
      termsOf({ ...asked, offer: { amountCentavos: 20_000_000, tenorMonths: 36 } }),
    ).toEqual({ terms: "₱200,000.00 over 36 months", asked: null });
  });

  it("fall back to what was asked for when an offer carries no terms that can be shown", () => {
    expect(
      termsOf({
        ...asked,
        offer: /** @type {any} */ ({ state: "AWAITING_BORROWER" }),
      }),
    ).toEqual({ terms: "₱200,000.00 over 36 months", asked: null });
  });
});

describe("offers of earlier applications that still wait", () => {
  const one = (/** @type {string} */ reference, /** @type {string} */ borrowerStatus) => ({
    reference,
    borrowerStatus,
  });

  it("are every application but the newest whose offer is ready, newest first", () => {
    expect(
      otherOffersWaiting([
        one("APP-000005", "OFFER_READY"),
        one("APP-000004", "OFFER_READY"),
        one("APP-000003", "SIGNED"),
        one("APP-000002", "OFFER_READY"),
        one("APP-000001", "RELEASED"),
      ]).map((application) => application.reference),
    ).toEqual(["APP-000004", "APP-000002"]);
  });

  it("are none when only the newest waits, or when there is nothing", () => {
    expect(otherOffersWaiting([one("APP-000002", "OFFER_READY"), one("APP-000001", "RECEIVED")])).toEqual([]);
    expect(otherOffersWaiting([])).toEqual([]);
  });
});

describe("a calendar date is read as a day, whatever the time zone", () => {
  it.each([
    ["2027-01-01", "1 January 2027"],
    ["2026-12-31", "31 December 2026"],
    ["2028-02-29", "29 February 2028"],
  ])("%s is %s", (iso, text) => {
    expect(dateText(iso)).toBe(text);
  });

  it("something that is not a date is not shown as one", () => {
    expect(dateText("2027-13-01")).toBe("-");
    expect(dateText("01/01/2027")).toBe("-");
    expect(dateText(/** @type {any} */ (undefined))).toBe("-");
  });
});

describe("the choices the Apply screen offers", () => {
  it("include F1's and F2's amounts and tenors, and one amount above what the product allows", () => {
    expect(AMOUNTS_CENTAVOS).toContain(15_000_000);
    expect(AMOUNTS_CENTAVOS).toContain(20_000_000);
    expect(AMOUNTS_CENTAVOS).toContain(5_000_000);
    expect(AMOUNTS_CENTAVOS).toContain(60_000_000);
    expect(TENORS_MONTHS).toEqual([12, 24, 36]);
  });

  it("send what was chosen, and each consent as ticked or not: an unticked box is a plain no", () => {
    expect(
      applicationOf({
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
        consentCreditBureau: true,
        consentTerms: false,
        somethingElse: "not sent",
      }),
    ).toEqual({
      requestedAmountCentavos: 15_000_000,
      requestedTenorMonths: 24,
      consentCreditBureau: true,
      consentDataProcessing: false,
      consentTerms: false,
    });
  });

  /** Spec: simulated-borrower-app, "What Apply waits for". */
  it.each([
    [{}, "To apply, choose an amount, choose how long and tick the three consents."],
    [
      { requestedAmountCentavos: 15_000_000 },
      "To apply, choose how long and tick the three consents.",
    ],
    [{ requestedTenorMonths: 24 }, "To apply, choose an amount and tick the three consents."],
    [
      { requestedAmountCentavos: 15_000_000, requestedTenorMonths: 24 },
      "To apply, tick the three consents.",
    ],
    [
      { requestedAmountCentavos: 15_000_000, requestedTenorMonths: 24, consentTerms: true },
      "To apply, tick the remaining 2 consents.",
    ],
    [
      {
        requestedAmountCentavos: 15_000_000,
        requestedTenorMonths: 24,
        consentTerms: true,
        consentCreditBureau: true,
      },
      "To apply, tick the remaining consent.",
    ],
    [
      { consentTerms: true, consentCreditBureau: true, consentDataProcessing: true },
      "To apply, choose an amount and choose how long.",
    ],
  ])("say what Apply waits for: %j", (chosen, sentence) => {
    expect(applyWaitsFor(chosen)).toBe(sentence);
  });

  it("wait for nothing once an amount, a term and the three consents are chosen", () => {
    expect(
      applyWaitsFor({
        requestedAmountCentavos: 60_000_000,
        requestedTenorMonths: 24,
        consentCreditBureau: true,
        consentDataProcessing: true,
        consentTerms: true,
      }),
      // Even an amount lending will refuse: that is lending's to say.
    ).toBeNull();
  });

  it("count a consent as given only when it is ticked: nothing else is a yes", () => {
    for (const notYes of [false, "true", 1, null, undefined]) {
      expect(
        applyWaitsFor({
          requestedAmountCentavos: 15_000_000,
          requestedTenorMonths: 24,
          consentCreditBureau: true,
          consentDataProcessing: true,
          consentTerms: notYes,
        }),
      ).toBe("To apply, tick the remaining consent.");
    }
  });

  it("ask for the three consents lending records", () => {
    expect(CONSENTS.map(([name]) => name)).toEqual([
      "consentCreditBureau",
      "consentDataProcessing",
      "consentTerms",
    ]);
  });
});

describe("what the loan application card says", () => {
  it.each([
    ["RECEIVED", "Received"],
    ["OFFER_READY", "Offer ready"],
    ["SIGNED", "Signed"],
    ["RELEASED", "Released"],
    ["NOT_APPROVED", "Not approved"],
  ])("%s reads %s, with a sentence", (status, words) => {
    expect(statusWords(status)).toBe(words);
    expect(statusSentence(status)).not.toBe("");
  });

  it("gives no reason, score or code for an application that was not approved", () => {
    expect(statusSentence("NOT_APPROVED")).toBe(
      "We are not able to offer you this loan.",
    );
    expect(statusSentence("NOT_APPROVED")).not.toMatch(/score|reason|code|because/i);
  });

  it("shows a status it does not know as it is", () => {
    expect(statusWords("SOMETHING_NEW")).toBe("SOMETHING_NEW");
    expect(statusSentence("SOMETHING_NEW")).toBe("");
  });

  it("greets a customer by first name", () => {
    expect(firstName("Maria Santos")).toBe("Maria");
    expect(firstName("  Joel Reyes ")).toBe("Joel");
  });
});

describe("notifications", () => {
  const received = (/** @type {string} */ id) => ({
    id,
    kind: "RECEIVED",
    reference: "APP-000001",
    amountCentavos: 15_000_000,
  });

  it("an application received reads 'Application received', with its reference", () => {
    expect(notificationWords(received("a"))).toEqual({
      title: "Application received",
      text: "APP-000001, for ₱150,000.00.",
    });
  });

  it("an offer ready and an agreement signed each say so, with the reference", () => {
    expect(
      notificationWords({
        kind: "OFFER_READY",
        reference: "APP-000001",
        amountCentavos: 12_000_000,
      }),
    ).toEqual({
      title: "Your offer is ready",
      text: "APP-000001: ₱120,000.00 is offered to you. Open it to accept and sign.",
    });
    expect(
      notificationWords({
        kind: "SIGNED",
        reference: "APP-000001",
        amountCentavos: 12_000_000,
      }).title,
    ).toBe("Agreement signed");
  });

  it("a release says how much, and to which account by its last four characters", () => {
    expect(
      notificationWords({
        kind: "RELEASED",
        reference: "APP-000001",
        amountCentavos: 15_000_000,
        accountReference: "SAV-10004821",
      }),
    ).toEqual({
      title: "₱150,000.00 was released to your account ending 4821",
      text: "APP-000001: your loan is booked.",
    });
    expect(
      notificationWords({
        kind: "RELEASED",
        reference: "APP-000001",
        amountCentavos: 15_000_000,
      }).title,
    ).toBe("₱150,000.00 was released");
  });

  it("the count is of those not yet seen", () => {
    const all = [received("a"), received("b"), received("c")];

    expect(unseen(all, [])).toHaveLength(3);
    expect(unseen(all, ["a", "c"]).map((one) => one.id)).toEqual(["b"]);
    expect(unseen(all, ["a", "b", "c"])).toEqual([]);
  });

  it("only what arrived since the last look is announced, and the first look announces nothing", () => {
    const before = [received("a")];
    const now = [received("b"), received("a")];

    expect(arrived(null, now)).toEqual([]);
    expect(arrived(before, now).map((one) => one.id)).toEqual(["b"]);
    expect(arrived(now, now)).toEqual([]);
  });
});

describe("the safe-retry key", () => {
  it("is made anew each time, and is one lending accepts: printable ASCII, 1 to 100 characters", () => {
    const first = newKey();
    const second = newKey();

    expect(first).not.toBe(second);
    for (const key of [first, second]) {
      expect(key).toMatch(/^[\x20-\x7E]{1,100}$/);
    }
  });

  it("is built from what it is given", () => {
    expect(newKey(() => "fixed")).toBe("app-fixed");
  });
});

describe("a failure is reported as it failed", () => {
  it("an outage names the service, says 503, that nothing was done and that trying again is possible", () => {
    const words = failureWords({
      status: 503,
      body: { service: "customer profile service" },
    });

    expect(words.title).toBe("The customer profile service is unavailable (503)");
    expect(words.lines).toEqual(["Nothing was done.", "You can try again."]);
  });

  it("a timeout names the service, says 504 and that trying again is safe", () => {
    const words = failureWords({
      status: 504,
      body: { service: "customer profile service" },
    });

    expect(words.title).toBe("The customer profile service did not answer (504)");
    expect(words.lines.join(" ")).toMatch(/safe to try again/);
  });

  it("the loan service itself unavailable reads the same way", () => {
    expect(
      failureWords({ status: 503, body: { service: "loan service" } }).title,
    ).toBe("The loan service is unavailable (503)");
  });

  it("no answer at all says the loan service did not answer, and that trying again is safe", () => {
    const words = failureWords(null);

    expect(words.title).toBe("The loan service did not answer");
    expect(words.lines.join(" ")).toMatch(/safe to try again/);
  });

  it("a refusal by lending is shown in lending's own words, with what it says of each field", () => {
    const words = failureWords({
      status: 422,
      body: {
        error: "The amount or the tenor is outside what this product allows.",
        errors: [
          {
            field: "requestedAmountCentavos",
            messages: ["The amount must be at most ₱500,000.00."],
          },
        ],
      },
    });

    expect(words.title).toBe(
      "The amount or the tenor is outside what this product allows.",
    );
    expect(words.lines).toEqual(["The amount must be at most ₱500,000.00."]);
  });

  it("another failure of a service says which, and its status", () => {
    expect(
      failureWords({ status: 502, body: { service: "lending system" } }).title,
    ).toBe("The lending system failed (502)");
  });
});

describe("the simulation", () => {
  it("a failure is set when any service will not answer normally", () => {
    expect(anyFailureSet([{ nextCall: "OK" }, { nextCall: "OK" }])).toBe(false);
    expect(anyFailureSet([{ nextCall: "OK" }, { nextCall: "TIMEOUT" }])).toBe(true);
    expect(anyFailureSet([])).toBe(false);
  });

  it("says how a service will answer its next call", () => {
    expect(nextCallWords("OK")).toBe("Answers normally");
    expect(nextCallWords("OUTAGE")).toBe("Next call: outage (503)");
    expect(nextCallWords("TIMEOUT")).toBe("Next call: timeout (no answer, 504)");
  });
});

describe("a time", () => {
  it("is shown as the Philippines reads it", () => {
    expect(formatWhen("2026-12-01T02:00:00.000Z")).toBe("1 Dec 2026, 10:00 AM");
    // Late in the evening in UTC is already the next day in Manila.
    expect(formatWhen("2026-12-31T16:30:00.000Z")).toBe("1 Jan 2027, 12:30 AM");
    expect(formatWhen("not a time")).toBe("not a time");
  });
});

describe("bank statements", () => {
  it("the status reads 'Bank statements needed', with a sentence of its own", () => {
    expect(statusWords("STATEMENTS_NEEDED")).toBe("Bank statements needed");
    expect(statusSentence("STATEMENTS_NEEDED")).toBe(
      "We need your recent bank statements to go on with your application.",
    );
  });

  it("a notification tells that statements are asked for, and that they are received, for the same reference", () => {
    const asked = notificationWords({
      kind: "STATEMENTS_NEEDED",
      reference: "APP-000001",
      amountCentavos: 15_000_000,
    });
    const received = notificationWords({
      kind: "STATEMENTS_RECEIVED",
      reference: "APP-000001",
      amountCentavos: 15_000_000,
    });

    expect(asked).toEqual({
      title: "Bank statements needed",
      text: "APP-000001: we need your recent bank statements. Open your home screen to give them.",
    });
    expect(received).toEqual({
      title: "Statements received",
      text: "APP-000001: we have your bank statements and are looking at your application.",
    });
  });

  it("they are counted as unseen until seen, and announced once when they arrive, newest first as given", () => {
    const base = { reference: "APP-000001", amountCentavos: 15_000_000 };
    const before = [
      { ...base, id: "x:statements_needed", kind: "STATEMENTS_NEEDED" },
      { ...base, id: "x:received", kind: "RECEIVED" },
    ];
    const now = [
      { ...base, id: "x:statements_received", kind: "STATEMENTS_RECEIVED" },
      ...before,
    ];

    expect(unseen(now, ["x:received"]).map((one) => one.id)).toEqual([
      "x:statements_received",
      "x:statements_needed",
    ]);
    expect(arrived(before, now).map((one) => one.kind)).toEqual([
      "STATEMENTS_RECEIVED",
    ]);
  });
});
