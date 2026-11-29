// @ts-check
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createService } from "@whitebank/sim-kit";
import { started } from "@whitebank/sim-kit/testing";
import { createCustomerProfile } from "@whitebank/sim-customer-profile";
import { createESignature } from "@whitebank/sim-e-signature";
import { afterEach, describe, expect, it } from "vitest";
import { notificationsOf } from "../src/notifications.js";
import { createLoanService } from "../src/service.js";

/**
 * The loan microservice, through its HTTP interface, with the real
 * customer profile and e-signature services behind it and a stand-in for
 * lending that records what it is sent and answers as a test says.
 *
 * Spec: openspec/specs/simulated-borrower-app.
 */
const KEY = "test-channel-key-0123456789-abcdefgh";
const APP_ORIGIN = "http://localhost:4002";

/** @type {(() => Promise<void>)[]} */
const stops = [];
afterEach(async () => {
  for (const stop of stops.splice(0).reverse()) await stop();
});

const APPLICATION = {
  id: "6f1c2e0a-0000-4000-8000-000000000001",
  reference: "APP-000001",
  channel: "WHITEBANK_APP",
  borrowerStatus: "RECEIVED",
  requestedAmountCentavos: 15_000_000,
  requestedTenorMonths: 24,
  submittedAt: "2026-12-01T02:00:00.000Z",
};

/** A stand-in for lending's channel routes. */
function lendingStandIn() {
  /** @type {{ path: string, body: any, headers: import("node:http").IncomingHttpHeaders }[]} */
  const received = [];
  /** @type {{ status: number, body: unknown } | null} */
  let next = null;
  /** @type {any[]} */
  let listed = [APPLICATION];
  const service = createService({
    name: "lending stand-in",
    provider: "stand-in",
    holdMs: 5000,
    routes: [
      {
        method: "POST",
        path: "/api/channel/applications",
        handle: ({ body, headers }) => {
          received.push({ path: "applications", body, headers });
          if (next) {
            const answer = next;
            next = null;
            return answer;
          }
          return { status: 201, body: APPLICATION };
        },
      },
      {
        method: "GET",
        path: "/api/channel/customers/:customer/applications",
        handle: ({ params, headers }) => {
          received.push({ path: `list ${params.customer}`, body: null, headers });
          if (params.customer === "CUS-0002") return { body: [] };
          return { body: listed };
        },
      },
      {
        method: "POST",
        path: "/api/channel/applications/:id/statements",
        handle: ({ params, body, headers }) => {
          received.push({ path: `statements ${params.id}`, body, headers });
          if (next) {
            const answer = next;
            next = null;
            return answer;
          }
          return {
            status: 200,
            body: { ...listed[0], borrowerStatus: "RECEIVED" },
          };
        },
      },
      {
        method: "POST",
        path: "/api/channel/applications/:id/offer/acceptance",
        handle: ({ params, body, headers }) => {
          received.push({ path: `accept ${params.id}`, body, headers });
          if (next) {
            const answer = next;
            next = null;
            return answer;
          }
          return {
            status: 200,
            body: { ...listed[0], borrowerStatus: "SIGNED" },
          };
        },
      },
    ],
  });
  return {
    service,
    received,
    /** What lending lists for Maria Santos. @param {any[]} applications */
    list: (applications) => {
      listed = applications;
    },
    /** @param {number} status @param {unknown} body */
    answerNext: (status, body) => {
      next = { status, body };
    },
  };
}

/** @param {Partial<Parameters<typeof createLoanService>[0]>} [options] */
async function running(options = {}) {
  const lending = lendingStandIn();
  const lendingApi = await started(lending.service);
  const profile = await started(createCustomerProfile({ holdMs: 5000 }));
  const eSignature = await started(createESignature({ holdMs: 5000 }));
  const api = await started(
    createLoanService({
      lendingUrl: lendingApi.base,
      customerProfileUrl: profile.base,
      eSignatureUrl: eSignature.base,
      channelKey: KEY,
      appOrigin: APP_ORIGIN,
      upstreamWaitMs: 700,
      lendingWaitMs: 1000,
      holdMs: 5000,
      ...options,
    }),
  );
  stops.push(lendingApi.stop, profile.stop, eSignature.stop, api.stop);
  return { api, lending, lendingApi, profile, eSignature };
}

const chosen = (/** @type {Record<string, unknown>} */ overrides = {}) => ({
  requestedAmountCentavos: 15_000_000,
  requestedTenorMonths: 24,
  consentCreditBureau: true,
  consentDataProcessing: true,
  consentTerms: true,
  ...overrides,
});
/**
 * @param {Awaited<ReturnType<typeof started>>} api
 * @param {unknown} body
 * @param {string} [key]
 * @param {string} [customer]
 */
const apply = (api, body, key = "key-1", customer = "CUS-0001") =>
  api.call("POST", `/customers/${customer}/applications`, body, {
    headers: { "Idempotency-Key": key },
  });

describe("the loan microservice", () => {
  it("lists the customers the page may act as, from the profile service", async () => {
    const { api } = await running();
    const { body } = await api.get("/customers");

    expect(body.customers).toHaveLength(5);
    expect(body.customers[0]).toEqual({
      customerReference: "CUS-0001",
      fullName: "Maria Santos",
    });
  });

  it("gives the dashboard: the account from the profile service, the applications from lending, and what to tell the customer", async () => {
    const { api } = await running();
    const { status, body } = await api.get("/customers/CUS-0001/dashboard");

    expect(status).toBe(200);
    expect(body.customer).toEqual({
      customerReference: "CUS-0001",
      fullName: "Maria Santos",
    });
    expect(body.account).toMatchObject({
      accountReference: "SAV-10004821",
      balanceCentavos: 4_235_075,
      transactions: [],
    });
    expect(body.applications).toEqual([APPLICATION]);
    expect(body.notifications).toEqual([
      {
        id: `${APPLICATION.id}:received`,
        kind: "RECEIVED",
        applicationId: APPLICATION.id,
        reference: "APP-000001",
        amountCentavos: 15_000_000,
        at: "2026-12-01T02:00:00.000Z",
      },
    ]);
  });

  it("answers the dashboard of a customer the profile service does not know with 404", async () => {
    const { api, lending } = await running();

    expect((await api.get("/customers/CUS-9999/dashboard")).status).toBe(404);
    expect(lending.received).toEqual([]);
  });

  it("sends an application to lending for the customer, as the channel identity, with the page's key", async () => {
    const { api, lending } = await running();
    const answer = await apply(api, chosen(), "key-maria-1");

    expect(answer.status).toBe(201);
    // The stand-in is built with the kit, which labels what it answers.
    expect(answer.body.application).toMatchObject(APPLICATION);
    expect(lending.received).toHaveLength(1);
    expect(lending.received[0].headers.authorization).toBe(`Bearer ${KEY}`);
    expect(lending.received[0].headers["idempotency-key"]).toBe("key-maria-1");
    expect(lending.received[0].body).toEqual({
      customerReference: "CUS-0001",
      requestedAmountCentavos: 15_000_000,
      requestedTenorMonths: 24,
      declaredMonthlyIncomeCentavos: 7_800_000,
      monthlyObligationsCentavos: 1_200_000,
      consentCreditBureau: true,
      consentDataProcessing: true,
      consentTerms: true,
    });
  });

  it("takes the income and obligations from the profile service, never from the page", async () => {
    const { api, lending } = await running();
    await apply(
      api,
      chosen({
        declaredMonthlyIncomeCentavos: 99_900_000,
        monthlyObligationsCentavos: 0,
        customerReference: "CUS-0005",
      }),
    );

    expect(lending.received[0].body).toMatchObject({
      customerReference: "CUS-0001",
      declaredMonthlyIncomeCentavos: 7_800_000,
      monthlyObligationsCentavos: 1_200_000,
    });
  });

  it("relays a repeat as lending answers it: 200", async () => {
    const { api, lending } = await running();
    lending.answerNext(200, APPLICATION);

    expect((await apply(api, chosen())).status).toBe(200);
  });
});

describe("the loan microservice decides nothing", () => {
  it("sends an amount lending refuses, and relays the refusal with its status and its sentence", async () => {
    const { api, lending } = await running();
    lending.answerNext(422, {
      type: "/problems/outside-product-limits",
      title: "Outside the product limits",
      status: 422,
      detail: "The amount or the tenor is outside what this product allows.",
      errors: [
        {
          field: "requestedAmountCentavos",
          messages: ["The amount must be at most ₱500,000.00."],
        },
      ],
    });

    const answer = await apply(
      api,
      chosen({ requestedAmountCentavos: 60_000_000 }),
    );

    expect(lending.received[0].body.requestedAmountCentavos).toBe(60_000_000);
    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({
      error: "The amount or the tenor is outside what this product allows.",
      type: "/problems/outside-product-limits",
      errors: [
        {
          field: "requestedAmountCentavos",
          messages: ["The amount must be at most ₱500,000.00."],
        },
      ],
    });
  });

  it("sends an application with a consent refused or missing: that is lending's to refuse", async () => {
    const { api, lending } = await running();
    lending.answerNext(422, {
      type: "/problems/application-incomplete",
      detail:
        "The application cannot be submitted until every required item is given.",
    });

    const refused = await apply(api, chosen({ consentTerms: false }));
    await apply(api, { requestedAmountCentavos: 1 }, "key-2");

    expect(refused.status).toBe(422);
    expect(refused.body.error).toBe(
      "The application cannot be submitted until every required item is given.",
    );
    expect(lending.received[0].body.consentTerms).toBe(false);
    // Nothing is filled in for the borrower: what was not chosen is not sent.
    expect(lending.received[1].body.requestedAmountCentavos).toBe(1);
    for (const notChosen of [
      "requestedTenorMonths",
      "consentCreditBureau",
      "consentDataProcessing",
      "consentTerms",
    ]) {
      expect(lending.received[1].body).not.toHaveProperty(notChosen);
    }
  });

  it("holds no amount, tenor or consent rule: its source names no limit and compares no amount", () => {
    const dir = fileURLToPath(new URL("../src/", import.meta.url));
    const source = readdirSync(dir)
      .map((file) => readFileSync(dir + file, "utf8"))
      .join("\n")
      // Comments say what the service does not do; only code is searched.
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");

    expect(source).not.toMatch(/minAmount|maxAmount|minTenor|maxTenor|limit/i);
    expect(source).not.toMatch(
      /requested(Amount|Tenor)\w*\s*[<>]|[<>]=?\s*\w*requested(Amount|Tenor)/,
    );
    expect(source).not.toMatch(/consent\w*\s*(===|!==|&&|\|\|)|!\s*\w*\.consent/);
  });

  it("allows the page's origin and no other", async () => {
    const { api } = await running();
    const fromElsewhere = await api.call("GET", "/customers", undefined, {
      headers: { Origin: "http://evil.example" },
    });
    const preflight = await api.call(
      "OPTIONS",
      "/customers/CUS-0001/applications",
      undefined,
      { headers: { Origin: "http://evil.example" } },
    );

    for (const answer of [fromElsewhere, preflight]) {
      const allowed = answer.headers.get("access-control-allow-origin");
      expect(allowed).toBe(APP_ORIGIN);
      expect(allowed).not.toBe("http://evil.example");
      expect(allowed).not.toBe("*");
    }
  });

  it("never gives the channel credential to the page", async () => {
    const { api, lending } = await running();
    lending.answerNext(401, { type: "/problems/not-signed-in", detail: "No." });

    const answers = [
      await api.get("/customers"),
      await api.get("/customers/CUS-0001/dashboard"),
      await apply(api, chosen()),
      await api.get("/simulation"),
      await api.get("/health"),
    ];

    for (const answer of answers) {
      expect(JSON.stringify(answer.body)).not.toContain(KEY);
      expect(JSON.stringify([...answer.headers])).not.toContain(KEY);
    }
  });
});

describe("the page's own reads use no failure up", () => {
  const dashboard = (/** @type {Awaited<ReturnType<typeof started>>} */ api) =>
    api.get("/customers/CUS-0001/dashboard");
  const nextCallOf = async (/** @type {Awaited<ReturnType<typeof started>>} */ service) =>
    (await service.get("/control")).body.nextCall;

  it("a dashboard read leaves the customer profile service's failure set, however often it is asked", async () => {
    const { api, profile } = await running();
    await profile.setNextCall("OUTAGE");

    for (let read = 0; read < 3; read += 1) {
      const answer = await dashboard(api);
      expect(answer.status).toBe(200);
      expect(answer.body.account.accountReference).toBe("SAV-10004821");
    }

    expect(await nextCallOf(profile)).toBe("OUTAGE");
  });

  it("the list of customers and a dashboard read leave the loan service's own failure set", async () => {
    const { api } = await running();
    await api.setNextCall("OUTAGE");

    expect((await api.get("/customers")).status).toBe(200);
    expect((await dashboard(api)).status).toBe(200);

    expect(await nextCallOf(api)).toBe("OUTAGE");
  });

  it("a timeout set at the customer profile service is not taken by a refresh either, and the page is answered at once", async () => {
    const { api, profile } = await running();
    await profile.setNextCall("TIMEOUT");
    const started = Date.now();

    expect((await dashboard(api)).status).toBe(200);

    expect(Date.now() - started).toBeLessThan(500);
    expect(await nextCallOf(profile)).toBe("TIMEOUT");
  });

  it("applying still meets the failure a refresh left alone: 503 naming the service, nothing sent to lending, and the setting used up", async () => {
    const { api, lending, profile } = await running();
    await profile.setNextCall("OUTAGE");
    await dashboard(api);
    await api.get("/customers");

    const failed = await apply(api, chosen());

    expect(failed.status).toBe(503);
    expect(failed.body.service).toBe("customer profile service");
    expect(
      lending.received.filter((one) => one.path === "applications"),
    ).toEqual([]);
    expect(await nextCallOf(profile)).toBe("OK");
  });

  it("applying still meets the loan service's own failure after any number of refreshes", async () => {
    const { api, lending } = await running();
    await api.setNextCall("OUTAGE");
    await dashboard(api);
    await dashboard(api);

    const failed = await apply(api, chosen());

    expect(failed.status).toBe(503);
    expect(
      lending.received.filter((one) => one.path === "applications"),
    ).toEqual([]);
    expect((await apply(api, chosen())).status).toBe(201);
  });

  it("a service that is really down is still reported by the dashboard: that is not the control's doing", async () => {
    const { api } = await running({ customerProfileUrl: "http://127.0.0.1:9" });

    const answer = await dashboard(api);

    expect(answer.status).toBe(503);
    expect(answer.body.service).toBe("customer profile service");
  });
});

describe("a service that fails is reported as it failed", () => {
  it("the customer profile service unavailable: 503 naming it, nothing sent to lending, and the next try goes through", async () => {
    const { api, lending, profile } = await running();
    await profile.setNextCall("OUTAGE");

    const failed = await apply(api, chosen());

    expect(failed.status).toBe(503);
    expect(failed.body).toMatchObject({
      error: "The customer profile service is unavailable.",
      service: "customer profile service",
    });
    expect(lending.received).toEqual([]);
    expect((await apply(api, chosen())).status).toBe(201);
  });

  it("the customer profile service silent: 504 naming it", async () => {
    const { api, lending, profile } = await running();
    await profile.setNextCall("TIMEOUT");

    const failed = await apply(api, chosen());

    expect(failed.status).toBe(504);
    expect(failed.body).toMatchObject({
      error: "The customer profile service did not answer in time.",
      service: "customer profile service",
    });
    expect(lending.received).toEqual([]);
  });

  it("lending not reachable: 503 naming lending", async () => {
    const { api } = await running({ lendingUrl: "http://127.0.0.1:9" });
    const failed = await apply(api, chosen());

    expect(failed.status).toBe(503);
    expect(failed.body.service).toBe("lending system");
  });

  it("lending does not answer in time: 504 naming lending", async () => {
    const { api, lendingApi } = await running();
    await lendingApi.setNextCall("TIMEOUT");

    const failed = await apply(api, chosen());

    expect(failed.status).toBe(504);
    expect(failed.body).toMatchObject({
      error: "The lending system did not answer in time.",
      service: "lending system",
    });
  });

  it("lending fails in a way of its own: 502 naming lending", async () => {
    const { api, lending } = await running();
    lending.answerNext(500, { type: "about:blank", title: "Internal Server Error" });

    const failed = await apply(api, chosen());

    expect(failed.status).toBe(502);
    expect(failed.body.service).toBe("lending system");
  });

  it("the loan service itself unavailable: 503, and nothing is sent to lending", async () => {
    const { api, lending } = await running();
    await api.put("/simulation/loan-service", { nextCall: "OUTAGE" });

    const failed = await apply(api, chosen());

    expect(failed.status).toBe(503);
    expect(failed.body.service).toBe("loan service");
    expect(lending.received).toEqual([]);
  });

  it("the loan service did the work and did not answer: the same key is sent again, so lending can tell", async () => {
    const { api, lending } = await running();
    await api.put("/simulation/loan-service", { nextCall: "TIMEOUT" });

    const unanswered = await api.unanswered(
      "POST",
      "/customers/CUS-0001/applications",
      chosen(),
      1500,
    );
    // The page sends the same key with every attempt from one Apply screen.
    await apply(api, chosen(), "key-1");

    expect(unanswered).toBe(true);
    expect(lending.received).toHaveLength(2);
  });
});

describe("accepting and signing an offer", () => {
  /**
   * Maria Santos's application with an offer awaiting her, whose envelope
   * the real e-signature service has prepared.
   * @param {Awaited<ReturnType<typeof running>>} system
   */
  async function offered(system, signer = "CUS-0001") {
    const envelope = (
      await system.eSignature.post("/envelopes", {
        idempotencyKey: `offer-${APPLICATION.id}`,
        applicationReference: APPLICATION.reference,
        signerReference: signer,
        signerName: "Maria Santos",
      })
    ).body;
    const application = {
      ...APPLICATION,
      borrowerStatus: "OFFER_READY",
      offer: {
        state: "AWAITING_BORROWER",
        amountCentavos: 15_000_000,
        preparedAt: "2026-12-01T02:00:01.000Z",
        acceptedAt: null,
        agreement: { envelopeReference: envelope.envelopeReference },
      },
    };
    system.lending.list([application]);
    return { application, envelope };
  }
  const accept = (/** @type {Awaited<ReturnType<typeof started>>} */ api, customer = "CUS-0001", id = APPLICATION.id) =>
    api.post(`/customers/${customer}/applications/${id}/offer/acceptance`);
  const accepted = (/** @type {ReturnType<typeof lendingStandIn>} */ lending) =>
    lending.received.filter((one) => one.path.startsWith("accept"));

  it("has the e-signature service record the customer's signature, then tells lending, as the channel identity and with nothing in the request", async () => {
    const system = await running();
    const { envelope } = await offered(system);

    const answer = await accept(system.api);

    expect(answer.status).toBe(200);
    expect(answer.body.application.borrowerStatus).toBe("SIGNED");
    const atTheService = (
      await system.eSignature.get(`/envelopes/${envelope.envelopeReference}`)
    ).body;
    expect(atTheService).toMatchObject({
      signed: true,
      signedByReference: "CUS-0001",
    });
    const [told] = accepted(system.lending);
    expect(told.path).toBe(`accept ${APPLICATION.id}`);
    expect(told.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(told.body).toBeUndefined();
  });

  it("signs once and tells lending again when it is pressed again: both steps are safe to repeat", async () => {
    const system = await running();
    const { envelope } = await offered(system);
    await accept(system.api);
    const first = (
      await system.eSignature.get(`/envelopes/${envelope.envelopeReference}`)
    ).body;

    const again = await accept(system.api);

    expect(again.status).toBe(200);
    const second = (
      await system.eSignature.get(`/envelopes/${envelope.envelopeReference}`)
    ).body;
    expect(second.signatureReference).toBe(first.signatureReference);
    expect(second.signedAt).toBe(first.signedAt);
    expect(accepted(system.lending)).toHaveLength(2);
  });

  it("the e-signature service unavailable: 503 naming it, lending is not told, and the next try signs", async () => {
    const system = await running();
    await offered(system);
    await system.eSignature.setNextCall("OUTAGE");

    const failed = await accept(system.api);

    expect(failed.status).toBe(503);
    expect(failed.body).toMatchObject({
      error: "The e-signature service is unavailable.",
      service: "e-signature service",
    });
    expect(accepted(system.lending)).toEqual([]);
    expect((await accept(system.api)).status).toBe(200);
  });

  it("the e-signature service silent: 504 naming it; the signature was recorded, and the next try tells lending", async () => {
    const system = await running();
    const { envelope } = await offered(system);
    await system.eSignature.setNextCall("TIMEOUT");

    const failed = await accept(system.api);

    expect(failed.status).toBe(504);
    expect(failed.body.service).toBe("e-signature service");
    expect(accepted(system.lending)).toEqual([]);
    // A timeout does the work and loses the answer.
    expect(
      (await system.eSignature.get(`/envelopes/${envelope.envelopeReference}`)).body
        .signed,
    ).toBe(true);
    expect((await accept(system.api)).status).toBe(200);
    expect(accepted(system.lending)).toHaveLength(1);
  });

  it("relays lending's refusal with its status and its sentence", async () => {
    const system = await running();
    await offered(system);
    system.lending.answerNext(503, {
      type: "/problems/service-unavailable",
      detail:
        "The e-signature service gave no answer that could be used. Nothing was recorded, and the request can be sent again.",
    });

    const failed = await accept(system.api);

    // Lending's own 503 is its answer, and names what it could not reach.
    expect(failed.status).toBe(503);
    expect(failed.body.service).toBe("lending system");
  });

  it("a customer can sign only their own: another customer's application is not found, and nothing is signed", async () => {
    const system = await running();
    const { envelope } = await offered(system);

    // Joel Reyes's list, as lending gives it, does not hold Maria Santos's application.
    const asJoel = await accept(system.api, "CUS-0002");

    expect(asJoel.status).toBe(404);
    expect(
      (await system.eSignature.get(`/envelopes/${envelope.envelopeReference}`)).body
        .signed,
    ).toBe(false);
    expect(accepted(system.lending)).toEqual([]);
  });

  it("an application with no offer is not signed: lending is asked, and its refusal relayed", async () => {
    const system = await running();
    system.lending.answerNext(409, {
      type: "/problems/wrong-state",
      detail: "This application has no offer awaiting the borrower.",
    });

    const refused = await accept(system.api);

    expect(refused.status).toBe(409);
    expect(refused.body.error).toBe(
      "This application has no offer awaiting the borrower.",
    );
  });

  it("an offer accepted before is not signed again: lending answers as it stands", async () => {
    const system = await running();
    const { application, envelope } = await offered(system);
    system.lending.list([
      {
        ...application,
        borrowerStatus: "SIGNED",
        offer: { ...application.offer, acceptedAt: "2026-12-01T02:06:00.000Z" },
      },
    ]);

    expect((await accept(system.api)).status).toBe(200);
    // The envelope here was never signed, and this request did not sign it.
    expect(
      (await system.eSignature.get(`/envelopes/${envelope.envelopeReference}`)).body
        .signed,
    ).toBe(false);
  });
});

describe("the simulation controls the page uses", () => {
  it("shows the loan service, the customer profile service and the e-signature service, and not the fraud check", async () => {
    const { api } = await running();
    const { body } = await api.get("/simulation");

    expect(body.services).toEqual([
      { id: "loan-service", label: "Loan service", nextCall: "OK" },
      {
        id: "customer-profile",
        label: "Customer profile service",
        nextCall: "OK",
      },
      { id: "e-signature", label: "E-signature service", nextCall: "OK" },
    ]);
    expect(JSON.stringify(body)).not.toMatch(/fraud/i);
  });

  it("sets a failure at another service, which that service then shows and uses", async () => {
    const { api, profile } = await running();

    const set = await api.put("/simulation/customer-profile", {
      nextCall: "OUTAGE",
    });

    expect(set.body).toMatchObject({ id: "customer-profile", nextCall: "OUTAGE" });
    expect((await profile.get("/control")).body.nextCall).toBe("OUTAGE");
    expect((await api.get("/simulation")).body.services[1].nextCall).toBe(
      "OUTAGE",
    );
  });

  it("reading the simulation, and setting it, uses no failure up", async () => {
    const { api } = await running();
    await api.put("/simulation/loan-service", { nextCall: "OUTAGE" });
    await api.put("/simulation/e-signature", { nextCall: "TIMEOUT" });

    for (let times = 0; times < 3; times += 1) {
      const { body } = await api.get("/simulation");
      expect(body.services.map((/** @type {any} */ one) => one.nextCall)).toEqual(
        ["OUTAGE", "OK", "TIMEOUT"],
      );
    }
  });

  it("sets a failure back", async () => {
    const { api } = await running();
    await api.put("/simulation/e-signature", { nextCall: "TIMEOUT" });

    const back = await api.put("/simulation/e-signature", { nextCall: "OK" });

    expect(back.body.nextCall).toBe("OK");
    expect((await api.get("/simulation")).body.services[2].nextCall).toBe("OK");
  });

  it("refuses a service it does not control with 404, and a setting that is not one of the three with 400", async () => {
    const { api } = await running();

    for (const name of ["constructor", "__proto__", "toString"]) {
      expect(
        (await api.put(`/simulation/${name}`, { nextCall: "OUTAGE" })).status,
      ).toBe(404);
    }
    expect(
      (await api.put("/simulation/fraud-check", { nextCall: "OUTAGE" })).status,
    ).toBe(404);
    expect(
      (await api.put("/simulation/loan-service", { nextCall: "SLOW" })).status,
    ).toBe(400);
    expect(
      (await api.put("/simulation/customer-profile", { nextCall: "SLOW" })).status,
    ).toBe(400);
  });
});

describe("notifications", () => {
  const older = { ...APPLICATION };
  const newer = {
    ...APPLICATION,
    id: "6f1c2e0a-0000-4000-8000-000000000002",
    reference: "APP-000002",
    requestedAmountCentavos: 5_000_000,
    submittedAt: "2026-12-02T02:00:00.000Z",
  };

  it("are worked out from the applications, newest first, each with an id that does not change", () => {
    const listed = notificationsOf([older, newer]);

    expect(listed.map((one) => one.reference)).toEqual([
      "APP-000002",
      "APP-000001",
    ]);
    expect(listed.map((one) => one.id)).toEqual([
      "6f1c2e0a-0000-4000-8000-000000000002:received",
      "6f1c2e0a-0000-4000-8000-000000000001:received",
    ]);
    expect(notificationsOf([older, newer])).toEqual(listed);
    expect(notificationsOf([])).toEqual([]);
  });

  it("tell of an offer when it is ready and when it is signed, with the amount offered, which can be less than was asked for", () => {
    const joels = {
      ...APPLICATION,
      requestedAmountCentavos: 20_000_000,
      offer: {
        amountCentavos: 12_000_000,
        preparedAt: "2026-12-01T03:00:00.000Z",
        acceptedAt: null,
      },
    };

    expect(notificationsOf([joels]).map((one) => [one.kind, one.amountCentavos, one.at])).toEqual([
      ["OFFER_READY", 12_000_000, "2026-12-01T03:00:00.000Z"],
      ["RECEIVED", 20_000_000, "2026-12-01T02:00:00.000Z"],
    ]);

    const signed = {
      ...joels,
      offer: { ...joels.offer, acceptedAt: "2026-12-01T04:00:00.000Z" },
    };
    expect(notificationsOf([signed]).map((one) => one.kind)).toEqual([
      "SIGNED",
      "OFFER_READY",
      "RECEIVED",
    ]);
    expect(notificationsOf([signed]).map((one) => one.id)).toEqual([
      `${APPLICATION.id}:signed`,
      `${APPLICATION.id}:offer_ready`,
      `${APPLICATION.id}:received`,
    ]);
  });

  it("tell of the release, with its own amount and the account it went to, newest of the four", () => {
    const booked = {
      ...APPLICATION,
      borrowerStatus: "RELEASED",
      offer: {
        amountCentavos: 15_000_000,
        preparedAt: "2026-12-01T02:00:01.000Z",
        acceptedAt: "2026-12-01T02:05:00.000Z",
      },
      loan: {
        release: {
          amountCentavos: 15_000_000,
          receivingAccountReference: "SAV-10004821",
          releasedAt: "2026-12-01T03:00:00.000Z",
        },
      },
    };

    const listed = notificationsOf([booked]);

    expect(listed.map((one) => one.kind)).toEqual([
      "RELEASED",
      "SIGNED",
      "OFFER_READY",
      "RECEIVED",
    ]);
    expect(listed[0]).toEqual({
      id: `${APPLICATION.id}:released`,
      kind: "RELEASED",
      applicationId: APPLICATION.id,
      reference: "APP-000001",
      amountCentavos: 15_000_000,
      at: "2026-12-01T03:00:00.000Z",
      accountReference: "SAV-10004821",
    });
    // The others name no account.
    expect(listed[1]).not.toHaveProperty("accountReference");
  });

  it("a release that names no account is told without one, and an application with no loan has no such notification", () => {
    const booked = {
      ...APPLICATION,
      loan: {
        release: {
          amountCentavos: 15_000_000,
          receivingAccountReference: null,
          releasedAt: "2026-12-01T03:00:00.000Z",
        },
      },
    };

    expect(notificationsOf([booked])[0]).not.toHaveProperty("accountReference");
    expect(
      notificationsOf([{ ...APPLICATION, loan: null }]).map((one) => one.kind),
    ).toEqual(["RECEIVED"]);
  });

  it("put the later step first when two happened at the same moment", () => {
    const atOnce = {
      ...APPLICATION,
      offer: {
        amountCentavos: 15_000_000,
        preparedAt: APPLICATION.submittedAt,
        acceptedAt: null,
      },
    };

    expect(notificationsOf([atOnce]).map((one) => one.kind)).toEqual([
      "OFFER_READY",
      "RECEIVED",
    ]);
  });
});

describe("giving bank statements", () => {
  const send = (/** @type {Awaited<ReturnType<typeof started>>} */ api, customer = "CUS-0002", id = APPLICATION.id) =>
    api.post(`/customers/${customer}/applications/${id}/statements`);
  const sent = (/** @type {ReturnType<typeof lendingStandIn>} */ lending) =>
    lending.received.filter((one) => one.path.startsWith("statements"));

  it("sends lending the customer reference and nothing else, as the channel identity, and relays its 200", async () => {
    const system = await running();

    const answer = await send(system.api);

    expect(answer.status).toBe(200);
    expect(answer.body.application).toMatchObject({ ...APPLICATION, borrowerStatus: "RECEIVED" });
    expect(sent(system.lending)).toHaveLength(1);
    const [told] = sent(system.lending);
    expect(told.path).toBe(`statements ${APPLICATION.id}`);
    expect(told.body).toEqual({ customerReference: "CUS-0002" });
    expect(told.headers.authorization).toBe(`Bearer ${KEY}`);
  });

  it("relays lending's 409 with its status and its sentence, having decided nothing", async () => {
    const system = await running();
    system.lending.answerNext(409, {
      type: "/problems/wrong-state",
      detail: "No statements are asked for this application.",
    });

    const answer = await send(system.api);

    expect(answer.status).toBe(409);
    expect(answer.body).toMatchObject({
      error: "No statements are asked for this application.",
      type: "/problems/wrong-state",
      service: "lending system",
    });
    expect(sent(system.lending)[0].body).toEqual({ customerReference: "CUS-0002" });
  });

  it("names the customer in the path, whoever it is, and the application as given", async () => {
    const system = await running();
    await send(system.api, "CUS-0001", "an-id");

    expect(sent(system.lending)[0]).toMatchObject({
      path: "statements an-id",
      body: { customerReference: "CUS-0001" },
    });
  });

  it("is subject to the failure control: an outage at the loan service is a 503 and tells lending nothing, and the repeat tells it", async () => {
    const system = await running();
    await system.api.setNextCall("OUTAGE");

    expect((await send(system.api)).status).toBe(503);
    expect(sent(system.lending)).toEqual([]);
    expect((await send(system.api)).status).toBe(200);
  });

  /** Spec: simulated-borrower-app, "The loan service gives no answer". */
  it("the loan service did the work and did not answer: lending was told, the page was not, and the repeat tells lending again", async () => {
    const system = await running();
    await system.api.put("/simulation/loan-service", { nextCall: "TIMEOUT" });

    const unanswered = await system.api.unanswered(
      "POST",
      `/customers/CUS-0002/applications/${APPLICATION.id}/statements`,
      undefined,
      1500,
    );

    // A timeout does the work and loses the answer: lending has the report.
    expect(unanswered).toBe(true);
    expect(sent(system.lending)).toHaveLength(1);

    // The page tries again. The relay decides nothing about a repeat: it
    // tells lending once more, and lending answers it as the application
    // stands, having received the statements once.
    const again = await send(system.api);
    expect(again.status).toBe(200);
    expect(sent(system.lending)).toHaveLength(2);
    expect(sent(system.lending).map((one) => one.body)).toEqual([
      { customerReference: "CUS-0002" },
      { customerReference: "CUS-0002" },
    ]);
  });

  it("passes the borrower's status and statements through on the dashboard", async () => {
    const system = await running();
    const asked = {
      ...APPLICATION,
      borrowerStatus: "STATEMENTS_NEEDED",
      statements: {
        months: 3,
        requestedAt: "2026-12-01T03:00:00.000Z",
        receivedAt: null,
      },
    };
    system.lending.list([asked]);

    const { body } = await system.api.get("/customers/CUS-0001/dashboard");

    expect(body.applications).toEqual([asked]);
    expect(body.notifications.map((/** @type {any} */ one) => one.kind)).toEqual([
      "STATEMENTS_NEEDED",
      "RECEIVED",
    ]);
  });
});

describe("notifications of statements", () => {
  const statements = {
    months: 3,
    requestedAt: "2026-12-01T03:00:00.000Z",
    receivedAt: null,
  };

  it("tell when statements are asked for, with the application's reference and its own id", () => {
    const listed = notificationsOf([{ ...APPLICATION, statements }]);

    expect(listed.map((one) => [one.kind, one.at, one.id])).toEqual([
      ["STATEMENTS_NEEDED", "2026-12-01T03:00:00.000Z", `${APPLICATION.id}:statements_needed`],
      ["RECEIVED", APPLICATION.submittedAt, `${APPLICATION.id}:received`],
    ]);
    expect(listed[0].reference).toBe("APP-000001");
  });

  it("tell when they are received, newest first, before an offer", () => {
    const received = {
      ...APPLICATION,
      statements: { ...statements, receivedAt: "2026-12-01T04:00:00.000Z" },
      offer: {
        amountCentavos: 15_000_000,
        preparedAt: "2026-12-01T05:00:00.000Z",
        acceptedAt: null,
      },
    };

    expect(notificationsOf([received]).map((one) => one.kind)).toEqual([
      "OFFER_READY",
      "STATEMENTS_RECEIVED",
      "STATEMENTS_NEEDED",
      "RECEIVED",
    ]);
  });

  it("put the later step first when asked and received at the same moment, and none when there are no statements", () => {
    const atOnce = {
      ...APPLICATION,
      statements: { ...statements, receivedAt: statements.requestedAt },
    };
    expect(notificationsOf([atOnce]).map((one) => one.kind)).toEqual([
      "STATEMENTS_RECEIVED",
      "STATEMENTS_NEEDED",
      "RECEIVED",
    ]);
    expect(
      notificationsOf([{ ...APPLICATION, statements: null }]).map((one) => one.kind),
    ).toEqual(["RECEIVED"]);
  });
});
