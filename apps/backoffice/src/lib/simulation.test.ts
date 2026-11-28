import { describe, expect, it } from "vitest";
import {
  armedSentences,
  BEHAVIOUR_CHOICES,
  behaviourLabel,
  CALL_BEHAVIOURS,
  isCallBehaviour,
  isSimulatedService,
  serviceName,
  servicePurpose,
  setNotice,
  SIMULATED_SERVICES,
} from "./simulation";

/** Spec: openspec/specs/simulated-services/spec.md, "Console simulation controls". */

describe("armedSentences", () => {
  /** Scenario: The notice goes when the failure is used. */
  it("says nothing when every service answers normally", () => {
    expect(
      armedSentences([
        { service: "CREDIT_BUREAU", nextCall: "OK" },
        { service: "SCREENING", nextCall: "OK" },
      ]),
    ).toEqual([]);
    expect(armedSentences([])).toEqual([]);
  });

  /** Scenario: Arming a failure in the console. */
  it("says the credit bureau will be unavailable for its next call", () => {
    expect(
      armedSentences([
        { service: "CREDIT_BUREAU", nextCall: "OUTAGE" },
        { service: "SCREENING", nextCall: "OK" },
      ]),
    ).toEqual(["The credit bureau will be unavailable for its next call."]);
  });

  it("says a timeout differently from an outage, and names each armed service", () => {
    expect(
      armedSentences([
        { service: "CREDIT_BUREAU", nextCall: "TIMEOUT" },
        { service: "SCREENING", nextCall: "OUTAGE" },
      ]),
    ).toEqual([
      "The credit bureau will not answer its next call in time.",
      "The screening service will be unavailable for its next call.",
    ]);
  });

  it("still warns about a behaviour or a service it does not know", () => {
    expect(
      armedSentences([{ service: "CORE_BANKING", nextCall: "SLOW" }]),
    ).toEqual(["The core_banking will be unavailable for its next call."]);
  });
});

describe("the words for services and behaviours", () => {
  it("names every simulated service and says what it does", () => {
    expect(SIMULATED_SERVICES.map(serviceName)).toEqual([
      "Credit bureau",
      "Screening service",
    ]);
    for (const service of SIMULATED_SERVICES) {
      expect(servicePurpose(service).length).toBeGreaterThan(20);
    }
  });

  it.each([
    ["OK", "Answers normally"],
    ["OUTAGE", "Unavailable for its next call"],
    ["TIMEOUT", "Does not answer its next call in time"],
  ])("shows %s as %s", (behaviour, label) => {
    expect(behaviourLabel(behaviour)).toBe(label);
  });

  it("shows what it does not know as it is", () => {
    expect(serviceName("CORE_BANKING")).toBe("CORE_BANKING");
    expect(servicePurpose("CORE_BANKING")).toBe("");
    expect(behaviourLabel("SLOW")).toBe("SLOW");
  });

  it("offers a button for every behaviour the API knows", () => {
    expect(BEHAVIOUR_CHOICES.map((choice) => choice.behaviour)).toEqual([
      ...CALL_BEHAVIOURS,
    ]);
  });
});

describe("what may be sent to the API", () => {
  it.each(["CREDIT_BUREAU", "SCREENING"])("accepts the service %s", (value) => {
    expect(isSimulatedService(value)).toBe(true);
  });

  it.each(["CORE_BANKING", "credit_bureau", "", "../auth/me", "SCREENING/x"])(
    "refuses %j as a service",
    (value) => {
      expect(isSimulatedService(value)).toBe(false);
    },
  );

  it.each(["OK", "OUTAGE", "TIMEOUT"])("accepts the behaviour %s", (value) => {
    expect(isCallBehaviour(value)).toBe(true);
  });

  it.each(["EXPLODE", "ok", ""])("refuses %j as a behaviour", (value) => {
    expect(isCallBehaviour(value)).toBe(false);
  });
});

describe("setNotice", () => {
  it("has no way to say a change worked: the settings shown are the confirmation", () => {
    expect(setNotice("done")).toBeNull();
  });

  it("says a refused change was not made", () => {
    expect(setNotice("refused")?.text).toContain("was not changed");
  });

  it("does not claim to know what happened when the service did not answer", () => {
    expect(setNotice("unreachable")?.text).toContain("it is not known");
  });

  it.each([undefined, "anything-else"])("says nothing for %j", (result) => {
    expect(setNotice(result)).toBeNull();
  });
});
