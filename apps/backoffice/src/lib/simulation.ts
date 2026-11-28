/**
 * The simulated services and their failure switches, as the console
 * presents them (kept in step with
 * apps/api/src/simulators/simulator-setting.entity.ts). No server-only code.
 */

export const SIMULATED_SERVICES = [
  "CREDIT_BUREAU",
  "SCREENING",
  "CORE_BANKING",
  "DISBURSEMENT",
] as const;
export type SimulatedService = (typeof SIMULATED_SERVICES)[number];

export const CALL_BEHAVIOURS = ["OK", "OUTAGE", "TIMEOUT"] as const;
export type CallBehaviour = (typeof CALL_BEHAVIOURS)[number];

/** How one simulated service will answer its next call. */
export interface SimulatorSetting {
  service: string;
  nextCall: string;
}

const SERVICE_NAMES: Record<SimulatedService, string> = {
  CREDIT_BUREAU: "Credit bureau",
  SCREENING: "Screening service",
  CORE_BANKING: "Core banking service",
  DISBURSEMENT: "Disbursement service",
};

const SERVICE_PURPOSES: Record<SimulatedService, string> = {
  CREDIT_BUREAU:
    "Gives the credit file: its depth, the bureau score, missed payments and defaults.",
  SCREENING:
    "Verifies the applicant's identity and checks sanctions and watchlists.",
  CORE_BANKING:
    "Opens the loan account of a booking and calculates its repayment schedule.",
  DISBURSEMENT: "Releases a booked loan's funds to the borrower.",
};

/**
 * The services that change something when they are called. For these a
 * timeout is the dangerous failure: the work is done and the answer lost.
 */
const DOES_WORK: readonly string[] = ["CORE_BANKING", "DISBURSEMENT"];

/** What each kind of failure means for a service, said on its card. */
export function failureNote(service: string): string {
  return DOES_WORK.includes(service)
    ? "An outage does nothing. A timeout does the work and then loses the answer: the booking fails although the work was done, and a retry with the same key finds it."
    : "An outage and a timeout both mean no answer: the decision is made without this service, and refers the application.";
}

/** A service the console does not know is shown by its own name. */
export function serviceName(service: string): string {
  return SERVICE_NAMES[service as SimulatedService] ?? service;
}

export function servicePurpose(service: string): string {
  return SERVICE_PURPOSES[service as SimulatedService] ?? "";
}

const BEHAVIOUR_LABELS: Record<CallBehaviour, string> = {
  OK: "Answers normally",
  OUTAGE: "Unavailable for its next call",
  TIMEOUT: "Does not answer its next call in time",
};

export function behaviourLabel(behaviour: string): string {
  return BEHAVIOUR_LABELS[behaviour as CallBehaviour] ?? behaviour;
}

/** The three things a switch can be set to, in the words on the buttons. */
export const BEHAVIOUR_CHOICES: { behaviour: CallBehaviour; label: string }[] =
  [
    { behaviour: "OK", label: "Answer normally" },
    { behaviour: "OUTAGE", label: "Fail the next call: outage" },
    { behaviour: "TIMEOUT", label: "Fail the next call: timeout" },
  ];

export function isSimulatedService(value: string): value is SimulatedService {
  return (SIMULATED_SERVICES as readonly string[]).includes(value);
}

export function isCallBehaviour(value: string): value is CallBehaviour {
  return (CALL_BEHAVIOURS as readonly string[]).includes(value);
}

/**
 * One sentence for each service with a failure armed. Empty when every
 * service answers normally, which is when no notice is shown.
 */
export function armedSentences(settings: SimulatorSetting[]): string[] {
  return settings
    .filter((setting) => setting.nextCall !== "OK")
    .map((setting) => {
      const name = serviceName(setting.service).toLowerCase();
      if (setting.nextCall !== "TIMEOUT") {
        return `The ${name} will be unavailable for its next call.`;
      }
      return DOES_WORK.includes(setting.service)
        ? `The ${name} will do its work on its next call and then not answer.`
        : `The ${name} will not answer its next call in time.`;
    });
}

/**
 * What the page says when a request to set a switch did not go through, as
 * the page's address carries it. There is no "it worked": the page shows the
 * settings as the API holds them, and that is the confirmation.
 */
export function setNotice(
  result: string | undefined,
): { tone: "bad"; text: string } | null {
  switch (result) {
    case "refused":
      return {
        tone: "bad",
        text: "The setting was not changed: the lending service refused the request.",
      };
    case "unreachable":
      return {
        tone: "bad",
        text: "The lending service did not answer, so it is not known whether the setting was changed. This page shows the settings as they are now.",
      };
    default:
      return null;
  }
}
