/**
 * How the console of edition 2.0 dresses what the API returned: the tone
 * of a status, the stages an application has come through, and a person's
 * initials. Display only. Nothing here is a lending rule: a status this
 * file does not know gets the plain tone and no stages, and is still shown
 * in its own words.
 */

export type Tone = "good" | "waiting" | "moving" | "bad" | "plain";

const TONES: Record<string, Tone> = {
  DRAFT: "plain",
  SUBMITTED: "plain",
  AUTO_APPROVED: "good",
  APPROVED: "good",
  BOOKED: "good",
  REFERRED: "waiting",
  STATEMENTS_REQUESTED: "waiting",
  RECOMMENDED: "waiting",
  ESCALATED: "waiting",
  READY_FOR_BOOKING: "moving",
  BOOKING_PENDING_CHECK: "moving",
  DECLINED: "bad",
  BOOKING_FAILED: "bad",
};

/** The tone a status is shown in. Its words stay as they are. */
export function statusTone(status: string): Tone {
  return Object.hasOwn(TONES, status) ? TONES[status] : "plain";
}

export const STAGES = [
  "Application",
  "Decision",
  "Review",
  "Approval",
  "Offer",
  "Booking",
  "Released",
] as const;
export type StageName = (typeof STAGES)[number];

export interface Stage {
  name: StageName;
  state: "passed" | "current" | "stopped" | "ahead";
}

/** The stage each status is at. */
const AT: Record<string, StageName> = {
  SUBMITTED: "Decision",
  REFERRED: "Review",
  // Waiting for the borrower's statements is part of the review.
  STATEMENTS_REQUESTED: "Review",
  RECOMMENDED: "Approval",
  ESCALATED: "Approval",
  AUTO_APPROVED: "Offer",
  APPROVED: "Offer",
  READY_FOR_BOOKING: "Booking",
  BOOKING_PENDING_CHECK: "Booking",
  BOOKING_FAILED: "Booking",
  BOOKED: "Released",
};

/**
 * The seven stages of an application that is past a draft, each marked as
 * passed, current, stopped or still ahead. Read from the status, and for a
 * declined application from whether its latest decision declined it: the
 * policy stops an application at Decision, an approver at Approval. No
 * stages for a draft or for a status this file does not know.
 */
export function stagesFor(application: {
  status: string;
  decision: { outcome: string } | null;
}): Stage[] {
  const { status } = application;
  let at: StageName | undefined;
  let stopped = false;
  if (status === "DECLINED") {
    at = application.decision?.outcome === "DECLINE" ? "Decision" : "Approval";
    stopped = true;
  } else if (Object.hasOwn(AT, status)) {
    at = AT[status];
    stopped = status === "BOOKING_FAILED";
  }
  if (!at) return [];

  const index = STAGES.indexOf(at);
  return STAGES.map((name, position) => ({
    name,
    state:
      position < index
        ? "passed"
        : position > index
          ? "ahead"
          : stopped
            ? "stopped"
            : "current",
  }));
}

/** "Maria Santos" is "MS"; one name gives one letter. */
export function initials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}
