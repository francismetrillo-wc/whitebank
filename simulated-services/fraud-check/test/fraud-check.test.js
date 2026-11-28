// @ts-check
import { started } from "@whitebank/sim-kit/testing";
import { afterEach, describe, expect, it } from "vitest";
import { createFraudCheck } from "../src/service.js";

/** @type {(() => Promise<void>)[]} */
const stops = [];
afterEach(async () => {
  await Promise.all(stops.splice(0).map((stop) => stop()));
});
async function running() {
  const api = await started(createFraudCheck({ holdMs: 3000 }));
  stops.push(api.stop);
  return api;
}

const APPLICANTS = [
  { reference: "APL-0001", fullName: "Maria Santos", dateOfBirth: "1995-03-14" },
  { reference: "APL-0002", fullName: "Joel Reyes", dateOfBirth: "1999-08-22" },
  { reference: "APL-0003", fullName: "Ramon Cruz", dateOfBirth: "1974-05-09" },
  { reference: "APL-0004", fullName: "Nico Villareal", dateOfBirth: "1991-01-30" },
  { reference: "APL-0005", fullName: "Rafael Gomez", dateOfBirth: "1982-07-17" },
];

describe("the simulated fraud check", () => {
  it.each(APPLICANTS)("finds $fullName clear, and says it is simulated", async (subject) => {
    const api = await running();
    const answer = await api.post("/checks", subject);

    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({
      reference: subject.reference,
      flagged: false,
      provider: { provider: "simulated-fraud-check", mode: "simulated" },
    });
  });

  it("refuses a check without the reference of a subject, with 400", async () => {
    const api = await running();

    expect((await api.post("/checks", { fullName: "Maria Santos" })).status).toBe(400);
    expect((await api.post("/checks")).status).toBe(400);
  });

  it("answers its health with its name", async () => {
    const api = await running();
    expect((await api.get("/health")).body).toMatchObject({
      status: "ok",
      service: "fraud check",
    });
  });

  it("an outage set at its control is not used by health or by the control, and fails one check", async () => {
    const api = await running();
    await api.setNextCall("OUTAGE");

    expect((await api.get("/health")).status).toBe(200);
    expect((await api.get("/control")).status).toBe(200);
    expect((await api.post("/checks", APPLICANTS[0])).status).toBe(503);
    expect((await api.post("/checks", APPLICANTS[0])).status).toBe(200);
  });

  it("a failure can be set back", async () => {
    const api = await running();
    await api.setNextCall("OUTAGE");
    await api.setNextCall("OK");

    expect((await api.post("/checks", APPLICANTS[0])).status).toBe(200);
  });

  it("refuses an unknown setting with 400, and keeps the one it had", async () => {
    const api = await running();

    expect((await api.setNextCall("SLOW")).status).toBe(400);
    expect((await api.get("/control")).body.nextCall).toBe("OK");
  });

  it("a timeout gives no answer", async () => {
    const api = await running();
    await api.setNextCall("TIMEOUT");

    expect(await api.unanswered("POST", "/checks", APPLICANTS[0])).toBe(true);
    expect((await api.post("/checks", APPLICANTS[0])).status).toBe(200);
  });
});
