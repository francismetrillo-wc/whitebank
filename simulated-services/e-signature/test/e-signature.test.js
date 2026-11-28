// @ts-check
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { started } from "@whitebank/sim-kit/testing";
import { afterEach, describe, expect, it } from "vitest";
import { createESignature } from "../src/service.js";

/** @type {(() => Promise<void> | void)[]} */
const cleanups = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});
/** @param {{ dataDir?: string }} [options] */
async function running(options = {}) {
  const api = await started(createESignature({ holdMs: 3000, ...options }));
  cleanups.push(api.stop);
  return api;
}
const envelopeFor = (/** @type {Record<string, unknown>} */ overrides = {}) => ({
  idempotencyKey: "offer-1",
  applicationReference: "APP-000001",
  signerReference: "CUS-0001",
  signerName: "Maria Santos",
  ...overrides,
});
const UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe("the simulated e-signature service", () => {
  it("prepares an envelope, which reads as not signed, and says it is simulated", async () => {
    const api = await running();
    const prepared = await api.post("/envelopes", envelopeFor());

    expect(prepared.status).toBe(201);
    expect(prepared.body.envelopeReference).toMatch(/^ENV-\d{6}$/);
    const read = await api.get(`/envelopes/${prepared.body.envelopeReference}`);
    expect(read.status).toBe(200);
    expect(read.body).toEqual({
      envelopeReference: prepared.body.envelopeReference,
      applicationReference: "APP-000001",
      signerReference: "CUS-0001",
      signerName: "Maria Santos",
      signed: false,
      signedByReference: null,
      signedAt: null,
      signatureReference: null,
      provider: { provider: "simulated-e-signature", mode: "simulated" },
    });
  });

  it("returns the same envelope for the same key, also when two arrive together", async () => {
    const api = await running();
    const first = await api.post("/envelopes", envelopeFor());

    const again = await api.post("/envelopes", envelopeFor());
    const together = await Promise.all([
      api.post("/envelopes", envelopeFor()),
      api.post("/envelopes", envelopeFor({ signerReference: "CUS-0002" })),
    ]);

    for (const repeat of [again, ...together]) {
      expect(repeat.status).toBe(200);
      expect(repeat.body.envelopeReference).toBe(first.body.envelopeReference);
      expect(repeat.body.signerReference).toBe("CUS-0001");
    }
    // Another key makes another envelope: the first key made only one.
    const other = await api.post(
      "/envelopes",
      envelopeFor({ idempotencyKey: "offer-other" }),
    );
    expect(other.body.envelopeReference).toBe("ENV-000002");
  });

  it("records the signer's signature, with a reference and a time", async () => {
    const api = await running();
    const { envelopeReference } = (await api.post("/envelopes", envelopeFor())).body;

    const signed = await api.post(`/envelopes/${envelopeReference}/signature`, {
      signerReference: "CUS-0001",
    });

    expect(signed.status).toBe(201);
    expect(signed.body.signatureReference).toMatch(/^SIG-\d{6}$/);
    expect(signed.body.signedAt).toMatch(UTC_INSTANT);
    expect((await api.get(`/envelopes/${envelopeReference}`)).body).toMatchObject({
      signed: true,
      signedByReference: "CUS-0001",
      signatureReference: signed.body.signatureReference,
      signedAt: signed.body.signedAt,
    });
  });

  it("signs once: a second signing returns the first signature", async () => {
    const api = await running();
    const { envelopeReference } = (await api.post("/envelopes", envelopeFor())).body;
    const path = `/envelopes/${envelopeReference}/signature`;
    const first = await api.post(path, { signerReference: "CUS-0001" });

    const again = await api.post(path, { signerReference: "CUS-0001" });

    expect(again.status).toBe(200);
    expect(again.body.signatureReference).toBe(first.body.signatureReference);
    expect(again.body.signedAt).toBe(first.body.signedAt);
  });

  it("refuses another signer with 422, and the envelope stays unsigned", async () => {
    const api = await running();
    const { envelopeReference } = (await api.post("/envelopes", envelopeFor())).body;

    const refused = await api.post(`/envelopes/${envelopeReference}/signature`, {
      signerReference: "CUS-0002",
    });

    expect(refused.status).toBe(422);
    expect((await api.get(`/envelopes/${envelopeReference}`)).body.signed).toBe(false);
  });

  it("answers an unknown envelope with 404, read or signed", async () => {
    const api = await running();

    expect((await api.get("/envelopes/ENV-999999")).status).toBe(404);
    expect(
      (
        await api.post("/envelopes/ENV-999999/signature", {
          signerReference: "CUS-0001",
        })
      ).status,
    ).toBe(404);
  });

  it.each([
    ["no key", { idempotencyKey: undefined }],
    ["no signer", { signerReference: undefined }],
    ["no signer's name", { signerName: undefined }],
    ["no application", { applicationReference: undefined }],
  ])("refuses an envelope with %s with 400, and makes none", async (_name, change) => {
    const api = await running();

    expect((await api.post("/envelopes", envelopeFor(change))).status).toBe(400);
    expect((await api.get("/envelopes/ENV-000001")).status).toBe(404);
  });

  it("refuses a signature that names no signer with 400", async () => {
    const api = await running();
    const { envelopeReference } = (await api.post("/envelopes", envelopeFor())).body;

    expect(
      (await api.post(`/envelopes/${envelopeReference}/signature`, {})).status,
    ).toBe(400);
  });
});

describe("a key or a reference is a caller's text, whatever it spells", () => {
  it.each(["constructor", "__proto__", "toString", "hasOwnProperty"])(
    "the key %s prepares one envelope, like any other key",
    async (key) => {
      const api = await running();

      const first = await api.post("/envelopes", envelopeFor({ idempotencyKey: key }));
      const again = await api.post("/envelopes", envelopeFor({ idempotencyKey: key }));

      expect(first.status).toBe(201);
      expect(first.body.envelopeReference).toBe("ENV-000001");
      expect(again.status).toBe(200);
      expect(again.body.envelopeReference).toBe("ENV-000001");
    },
  );

  it.each(["constructor", "__proto__", "toString"])(
    "the envelope %s is not found, read or signed",
    async (reference) => {
      const api = await running();
      await api.post("/envelopes", envelopeFor());

      expect((await api.get(`/envelopes/${reference}`)).status).toBe(404);
      expect(
        (
          await api.post(`/envelopes/${reference}/signature`, {
            signerReference: "CUS-0001",
          })
        ).status,
      ).toBe(404);
    },
  );

  it("never returns the key an envelope was prepared under", async () => {
    const api = await running();
    const prepared = await api.post("/envelopes", envelopeFor());
    const read = await api.get(`/envelopes/${prepared.body.envelopeReference}`);
    const signed = await api.post(
      `/envelopes/${prepared.body.envelopeReference}/signature`,
      { signerReference: "CUS-0001" },
    );

    for (const answer of [prepared, read, signed]) {
      expect(answer.body).not.toHaveProperty("idempotencyKey");
      expect(JSON.stringify(answer.body)).not.toContain("offer-1");
    }
  });
});

describe("the failure control of the e-signature service", () => {
  it("a timeout prepares the envelope and does not answer; the same key then returns it, the only one", async () => {
    const api = await running();
    await api.setNextCall("TIMEOUT");
    const request = envelopeFor({ idempotencyKey: "offer-2" });

    expect(await api.unanswered("POST", "/envelopes", request)).toBe(true);
    const again = await api.post("/envelopes", request);

    expect(again.status).toBe(200);
    expect(again.body.envelopeReference).toBe("ENV-000001");
    expect((await api.get("/envelopes/ENV-000002")).status).toBe(404);
  });

  it("an outage prepares nothing", async () => {
    const api = await running();
    await api.setNextCall("OUTAGE");

    expect((await api.post("/envelopes", envelopeFor())).status).toBe(503);
    expect((await api.get("/envelopes/ENV-000001")).status).toBe(404);
    expect((await api.post("/envelopes", envelopeFor())).status).toBe(201);
  });
});

describe("the state of the e-signature service", () => {
  it("survives a restart: a signed envelope reads as signed, with the same reference and time", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "e-signature-"));
    cleanups.push(() => rmSync(dataDir, { recursive: true, force: true }));
    const first = await running({ dataDir });
    const { envelopeReference } = (await first.post("/envelopes", envelopeFor())).body;
    const signed = await first.post(`/envelopes/${envelopeReference}/signature`, {
      signerReference: "CUS-0001",
    });
    await first.stop();

    const second = await running({ dataDir });
    expect((await second.get(`/envelopes/${envelopeReference}`)).body).toMatchObject({
      signed: true,
      signatureReference: signed.body.signatureReference,
      signedAt: signed.body.signedAt,
    });
    // The key is remembered too: preparing again makes no second envelope.
    expect((await second.post("/envelopes", envelopeFor())).body.envelopeReference).toBe(
      envelopeReference,
    );
  });

  it("reads a state file written when envelopes were kept under their references", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "e-signature-"));
    cleanups.push(() => rmSync(dataDir, { recursive: true, force: true }));
    writeFileSync(
      join(dataDir, "e-signature.json"),
      JSON.stringify({
        envelopes: {
          "ENV-000001": {
            envelopeReference: "ENV-000001",
            applicationReference: "APP-000001",
            signerReference: "CUS-0001",
            signerName: "Maria Santos",
            signed: false,
            signedByReference: null,
            signedAt: null,
            signatureReference: null,
          },
        },
        byKey: { "offer-1": "ENV-000001" },
        nextEnvelope: 2,
        nextSignature: 1,
      }),
    );

    const api = await running({ dataDir });
    expect((await api.get("/envelopes/ENV-000001")).body.signerReference).toBe(
      "CUS-0001",
    );
    // Its key is still its key: preparing again makes no second envelope.
    const again = await api.post("/envelopes", envelopeFor());
    expect(again.status).toBe(200);
    expect(again.body.envelopeReference).toBe("ENV-000001");
    expect(
      (await api.post("/envelopes", envelopeFor({ idempotencyKey: "offer-9" })))
        .body.envelopeReference,
    ).toBe("ENV-000002");
  });
});
