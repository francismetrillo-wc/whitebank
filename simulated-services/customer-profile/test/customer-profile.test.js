// @ts-check
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { started } from "@whitebank/sim-kit/testing";
import { afterEach, describe, expect, it } from "vitest";
import { firstState } from "../src/customers.js";
import { createCustomerProfile } from "../src/service.js";

/** @type {(() => Promise<void> | void)[]} */
const cleanups = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/** @param {{ dataDir?: string }} [options] */
async function running(options = {}) {
  const api = await started(createCustomerProfile({ holdMs: 3000, ...options }));
  cleanups.push(api.stop);
  return api;
}
function directory() {
  const dir = mkdtempSync(join(tmpdir(), "customer-profile-"));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const credit = (/** @type {Record<string, unknown>} */ overrides = {}) => ({
  idempotencyKey: "k1",
  amountCentavos: 15_000_000,
  description: "Loan proceeds",
  ...overrides,
});
const balanceOf = async (/** @type {Awaited<ReturnType<typeof running>>} */ api, /** @type {string} */ customer) =>
  (await api.get(`/customers/${customer}`)).body.account.balanceCentavos;

describe("the simulated customer profile service", () => {
  it("returns Maria Santos's profile, and says it is simulated", async () => {
    const api = await running();
    const answer = await api.get("/customers/CUS-0001");

    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({
      customerReference: "CUS-0001",
      fullName: "Maria Santos",
      monthlyIncomeCentavos: 7_800_000,
      monthlyObligationsCentavos: 1_200_000,
      account: {
        accountReference: "SAV-10004821",
        kind: "SAVINGS",
        balanceCentavos: 4_235_075,
        transactions: [],
      },
      provider: { provider: "simulated-customer-profile", mode: "simulated" },
    });
  });

  it("holds the five customers with the name, income and obligations lending has on file for each", async () => {
    // Lending's own seed, read as text: this package depends on nothing of
    // lending's, and a difference between the two is a failure here.
    const seed = readFileSync(
      fileURLToPath(
        new URL(
          "../../../apps/api/src/demo-data/demo-applicants.ts",
          import.meta.url,
        ),
      ),
      "utf8",
    );
    const onFile = [
      ...seed.matchAll(
        /coreCustomerReference: '(CUS-\d{4})',\s+fullName: '([^']+)',[\s\S]*?monthlyIncomeCentavos: ([\d_]+),\s+monthlyObligationsCentavos: ([\d_]+),/g,
      ),
    ].map(([, customerReference, fullName, income, obligations]) => ({
      customerReference,
      fullName,
      monthlyIncomeCentavos: Number(income.replaceAll("_", "")),
      monthlyObligationsCentavos: Number(obligations.replaceAll("_", "")),
    }));
    expect(onFile).toHaveLength(5);

    const api = await running();
    for (const applicant of onFile) {
      const { body } = await api.get(`/customers/${applicant.customerReference}`);
      expect(body).toMatchObject(applicant);
    }
    expect((await api.get("/customers/CUS-0002")).body.account).toMatchObject({
      accountReference: "SAV-10007356",
      balanceCentavos: 812_040,
    });
  });

  it("lists the customers, each with its reference and name, in the order of their references", async () => {
    const api = await running();
    const { body } = await api.get("/customers");

    expect(body.customers).toEqual([
      { customerReference: "CUS-0001", fullName: "Maria Santos" },
      { customerReference: "CUS-0002", fullName: "Joel Reyes" },
      { customerReference: "CUS-0003", fullName: "Ramon Cruz" },
      { customerReference: "CUS-0004", fullName: "Nico Villareal" },
      { customerReference: "CUS-0005", fullName: "Rafael Gomez" },
    ]);
  });

  it("answers an unknown customer with 404", async () => {
    const api = await running();
    expect((await api.get("/customers/CUS-9999")).status).toBe(404);
  });

  it("refuses a route it does not have, a DELETE, a body that is not JSON and one of 11 kB", async () => {
    const api = await running();

    expect((await api.get("/nothing")).status).toBe(404);
    expect((await api.call("DELETE", "/customers/CUS-0001")).status).toBe(405);
    expect(
      (
        await api.call("POST", "/accounts/SAV-10004821/credits", undefined, {
          raw: "not json",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await api.post(
          "/accounts/SAV-10004821/credits",
          credit({ description: "x".repeat(11 * 1024) }),
        )
      ).status,
    ).toBe(400);
    expect(await balanceOf(api, "CUS-0001")).toBe(4_235_075);
  });
});

describe("a credit", () => {
  it("raises the balance and adds a transaction", async () => {
    const api = await running();
    const answer = await api.post("/accounts/SAV-10004821/credits", credit());

    expect(answer.status).toBe(201);
    expect(answer.body.transaction).toMatchObject({
      reference: "TXN-000001",
      description: "Loan proceeds",
      amountCentavos: 15_000_000,
      balanceAfterCentavos: 19_235_075,
    });
    const { account } = (await api.get("/customers/CUS-0001")).body;
    expect(account.balanceCentavos).toBe(19_235_075);
    expect(account.transactions[0]).toMatchObject({
      description: "Loan proceeds",
      amountCentavos: 15_000_000,
    });
  });

  it("is made once for a key: a repeat, even for another amount, returns the first and credits nothing", async () => {
    const api = await running();
    const first = await api.post("/accounts/SAV-10004821/credits", credit());

    const again = await api.post("/accounts/SAV-10004821/credits", credit());
    const other = await api.post(
      "/accounts/SAV-10004821/credits",
      credit({ amountCentavos: 1 }),
    );

    for (const repeat of [again, other]) {
      expect(repeat.status).toBe(200);
      expect(repeat.body.transaction).toEqual(first.body.transaction);
    }
    expect(await balanceOf(api, "CUS-0001")).toBe(19_235_075);
  });

  it("is made once when four with one key arrive at the same moment", async () => {
    const api = await running();
    const request = credit({ idempotencyKey: "k2", amountCentavos: 12_000_000 });

    const answers = await Promise.all(
      Array.from({ length: 4 }, () =>
        api.post("/accounts/SAV-10007356/credits", request),
      ),
    );

    expect(answers.map((answer) => answer.status).sort()).toEqual([
      200, 200, 200, 201,
    ]);
    expect(await balanceOf(api, "CUS-0002")).toBe(12_812_040);
  });

  it("to an unknown account is refused with 404, and no balance changes", async () => {
    const api = await running();

    expect(
      (await api.post("/accounts/SAV-99999999/credits", credit())).status,
    ).toBe(404);
    for (const customer of firstState().customers) {
      expect(await balanceOf(api, customer.customerReference)).toBe(
        customer.account?.balanceCentavos,
      );
    }
  });

  it.each([
    ["an amount of zero", { amountCentavos: 0 }],
    ["a negative amount", { amountCentavos: -100 }],
    ["a fraction of a centavo", { amountCentavos: 100.5 }],
    ["an amount written as text", { amountCentavos: "100" }],
    ["no key", { idempotencyKey: undefined }],
    ["a key of 101 characters", { idempotencyKey: "k".repeat(101) }],
    ["no description", { description: undefined }],
  ])("with %s is refused with 400, and the balance stays", async (_name, change) => {
    const api = await running();
    const answer = await api.post(
      "/accounts/SAV-10004821/credits",
      credit({ amountCentavos: 100, ...change }),
    );

    expect(answer.status).toBe(400);
    expect(await balanceOf(api, "CUS-0001")).toBe(4_235_075);
  });
});

describe("a key is a caller's text, whatever it spells", () => {
  it.each(["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf"])(
    "the key %s credits once, like any other key",
    async (key) => {
      const api = await running();
      const request = credit({ idempotencyKey: key, amountCentavos: 100 });

      const first = await api.post("/accounts/SAV-10004821/credits", request);
      const again = await api.post("/accounts/SAV-10004821/credits", request);

      expect(first.status).toBe(201);
      expect(first.body.transaction.amountCentavos).toBe(100);
      expect(again.status).toBe(200);
      expect(again.body.transaction).toEqual(first.body.transaction);
      expect(await balanceOf(api, "CUS-0001")).toBe(4_235_175);
    },
  );

  it.each(["constructor", "__proto__", "toString"])(
    "the customer %s and the account %s are not found",
    async (name) => {
      const api = await running();

      expect((await api.get(`/customers/${name}`)).status).toBe(404);
      expect(
        (await api.post(`/accounts/${name}/credits`, credit())).status,
      ).toBe(404);
    },
  );

  it("survives a restart with such a key in its file", async () => {
    const dataDir = directory();
    const first = await running({ dataDir });
    await first.post(
      "/accounts/SAV-10004821/credits",
      credit({ idempotencyKey: "__proto__" }),
    );
    await first.stop();

    const second = await running({ dataDir });
    expect(
      (
        await second.post(
          "/accounts/SAV-10004821/credits",
          credit({ idempotencyKey: "__proto__" }),
        )
      ).status,
    ).toBe(200);
    expect(await balanceOf(second, "CUS-0001")).toBe(19_235_075);
  });
});

describe("a read made to show a screen uses no failure up", () => {
  it("a read for a screen leaves an outage set, however often, and the next read that is a step meets it", async () => {
    const api = await running();
    await api.setNextCall("OUTAGE");

    const first = await api.getForDisplay("/customers/CUS-0001");
    const second = await api.getForDisplay("/customers/CUS-0001");

    expect([first.status, second.status]).toEqual([200, 200]);
    expect(first.body.account.accountReference).toBe("SAV-10004821");
    expect((await api.get("/control")).body.nextCall).toBe("OUTAGE");

    expect((await api.get("/customers/CUS-0001")).status).toBe(503);
    expect((await api.get("/control")).body.nextCall).toBe("OK");
  });

  it("a read for a screen leaves a timeout set, and is answered at once", async () => {
    const api = await running();
    await api.setNextCall("TIMEOUT");
    const started = Date.now();

    const read = await api.getForDisplay("/customers/CUS-0001");

    expect(read.status).toBe(200);
    expect(Date.now() - started).toBeLessThan(500);
    expect((await api.get("/control")).body.nextCall).toBe("TIMEOUT");
  });

  it("the list of customers can be read for a screen too", async () => {
    const api = await running();
    await api.setNextCall("OUTAGE");

    expect((await api.getForDisplay("/customers")).status).toBe(200);
    expect((await api.get("/control")).body.nextCall).toBe("OUTAGE");
  });

  it("a request that changes something is never taken out of a failure's way: a credit with the mark still meets the outage", async () => {
    const api = await running();
    await api.setNextCall("OUTAGE");

    const credit = await api.call(
      "POST",
      "/accounts/SAV-10004821/credits",
      { idempotencyKey: "k9", amountCentavos: 15_000_000, description: "Loan proceeds" },
      { headers: { "X-Read-For-Display": "1" } },
    );

    expect(credit.status).toBe(503);
    expect((await api.get("/control")).body.nextCall).toBe("OK");
    expect(
      (await api.get("/customers/CUS-0001")).body.account.balanceCentavos,
    ).toBe(4_235_075);
  });

  it.each(["yes", "true", "0", ""])(
    "any other value of the header marks nothing: %j",
    async (value) => {
      const api = await running();
      await api.setNextCall("OUTAGE");

      const read = await api.call("GET", "/customers/CUS-0001", undefined, {
        headers: { "X-Read-For-Display": value },
      });

      expect(read.status).toBe(503);
    },
  );
});

describe("the failure control of the customer profile service", () => {
  it("an outage is used up by one call", async () => {
    const api = await running();
    await api.setNextCall("OUTAGE");

    expect((await api.get("/customers/CUS-0001")).status).toBe(503);
    expect((await api.get("/customers/CUS-0001")).status).toBe(200);
    expect((await api.get("/control")).body.nextCall).toBe("OK");
  });

  it("an outage credits nothing, and the same key then credits", async () => {
    const api = await running();
    await api.setNextCall("OUTAGE");
    const request = credit({ idempotencyKey: "k3" });

    expect((await api.post("/accounts/SAV-10004821/credits", request)).status).toBe(503);
    expect(await balanceOf(api, "CUS-0001")).toBe(4_235_075);
    expect((await api.post("/accounts/SAV-10004821/credits", request)).status).toBe(201);
  });

  it("a timeout credits and does not answer, and the same key then credits nothing more", async () => {
    const api = await running();
    await api.setNextCall("TIMEOUT");
    const request = credit({ idempotencyKey: "k4" });

    expect(
      await api.unanswered("POST", "/accounts/SAV-10004821/credits", request),
    ).toBe(true);
    expect(await balanceOf(api, "CUS-0001")).toBe(19_235_075);
    expect((await api.post("/accounts/SAV-10004821/credits", request)).status).toBe(200);
    expect(await balanceOf(api, "CUS-0001")).toBe(19_235_075);
  });
});

describe("the state of the customer profile service", () => {
  it("survives a restart: the balance, and the key that made it", async () => {
    const dataDir = directory();
    const first = await running({ dataDir });
    await first.post("/accounts/SAV-10004821/credits", credit());
    await first.stop();

    const second = await running({ dataDir });
    expect(await balanceOf(second, "CUS-0001")).toBe(19_235_075);
    expect(
      (await second.post("/accounts/SAV-10004821/credits", credit())).status,
    ).toBe(200);
    expect(await balanceOf(second, "CUS-0001")).toBe(19_235_075);
  });

  it("is the first state in an empty data directory", async () => {
    const api = await running({ dataDir: directory() });
    const { account } = (await api.get("/customers/CUS-0001")).body;

    expect(account.balanceCentavos).toBe(4_235_075);
    expect(account.transactions).toEqual([]);
  });

  it("reads a state file written when credits were kept under their keys", async () => {
    const dataDir = directory();
    const state = /** @type {any} */ (firstState());
    state.customers[0].account.balanceCentavos = 19_235_075;
    state.credits = {
      k1: {
        accountReference: "SAV-10004821",
        transaction: {
          reference: "TXN-000001",
          description: "Loan proceeds",
          amountCentavos: 15_000_000,
          balanceAfterCentavos: 19_235_075,
          at: "2026-12-01T02:00:00.000Z",
        },
      },
    };
    state.nextTransaction = 2;
    writeFileSync(join(dataDir, "customer-profile.json"), JSON.stringify(state));

    const api = await running({ dataDir });
    // The key that made the credit is still known, and credits nothing more.
    const again = await api.post("/accounts/SAV-10004821/credits", credit());
    expect(again.status).toBe(200);
    expect(again.body.transaction.reference).toBe("TXN-000001");
    expect(await balanceOf(api, "CUS-0001")).toBe(19_235_075);
    // And a new key credits.
    expect(
      (
        await api.post(
          "/accounts/SAV-10004821/credits",
          credit({ idempotencyKey: "k-new", amountCentavos: 100 }),
        )
      ).status,
    ).toBe(201);
  });

  it("can be started on data a test wrote: a customer with no account", async () => {
    const dataDir = directory();
    const state = firstState();
    state.customers[3].account = null;
    writeFileSync(join(dataDir, "customer-profile.json"), JSON.stringify(state));

    const api = await running({ dataDir });
    expect((await api.get("/customers/CUS-0004")).body.account).toBeNull();
  });
});
