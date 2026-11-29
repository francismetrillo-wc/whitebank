// @ts-check
/**
 * The page's own logic, apart from the screen: how an amount is written,
 * what a status is called, what a notification says, when a safe-retry key
 * is made. No DOM here, so every line of it is tested.
 *
 * None of it is a lending rule. The page offers choices and words; whether
 * an application is allowed is lending's to say (ADR-005 R9).
 */

/**
 * The amounts and tenors the Apply screen offers. They are a menu, not a
 * rule: the largest amount is above what the product allows, on purpose,
 * so that lending can be seen refusing it.
 */
export const AMOUNTS_CENTAVOS = [
  5_000_000, 15_000_000, 20_000_000, 40_000_000, 60_000_000,
];
export const TENORS_MONTHS = [12, 24, 36];

/** The three consents, in the order the screen asks for them. */
export const CONSENTS = /** @type {const} */ ([
  ["consentCreditBureau", "I agree to a credit bureau check."],
  ["consentDataProcessing", "I agree to the processing of my personal data."],
  ["consentTerms", "I agree to the terms and conditions."],
]);

/**
 * What the Apply screen sends: the amount and tenor chosen, and each
 * consent as it stands on the screen, ticked or not. A box left unticked
 * is "no", said plainly, so that lending can say which consent it needs.
 * @param {Record<string, unknown>} chosen
 */
export function applicationOf(chosen) {
  return {
    requestedAmountCentavos: chosen.requestedAmountCentavos,
    requestedTenorMonths: chosen.requestedTenorMonths,
    ...Object.fromEntries(
      CONSENTS.map(([name]) => [name, chosen[name] === true]),
    ),
  };
}

/**
 * What the Apply screen is waiting for before it offers Apply, as a
 * sentence, or null when it waits for nothing: an amount, a term, and the
 * three consents the screen asks for.
 *
 * This is a convenience of the page and not a rule. What is sent is each
 * consent as it stands (`applicationOf`), and whether an application may
 * be made without one is lending's to say, which it does.
 * @param {Record<string, unknown>} chosen
 * @returns {string | null}
 */
export function applyWaitsFor(chosen) {
  /** @type {string[]} */
  const waits = [];
  if (chosen.requestedAmountCentavos === undefined) waits.push("choose an amount");
  if (chosen.requestedTenorMonths === undefined) waits.push("choose how long");
  const unticked = CONSENTS.filter(([name]) => chosen[name] !== true).length;
  if (unticked === CONSENTS.length) waits.push("tick the three consents");
  else if (unticked === 1) waits.push("tick the remaining consent");
  else if (unticked > 1) waits.push(`tick the remaining ${unticked} consents`);
  if (waits.length === 0) return null;
  const last = waits.pop();
  return `To apply, ${waits.length > 0 ? `${waits.join(", ")} and ${last}` : last}.`;
}

/**
 * An amount in pesos, from whole centavos, with integer arithmetic only: no
 * amount is ever divided as a fraction (ADR-001 R6).
 * @param {number} centavos
 * @returns {string} for example ₱150,000.00
 */
export function formatPesos(centavos) {
  if (!Number.isSafeInteger(centavos)) return "₱-";
  const sign = centavos < 0 ? "-" : "";
  const whole = BigInt(centavos < 0 ? -centavos : centavos);
  const pesos = (whole / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const cents = (whole % 100n).toString().padStart(2, "0");
  return `${sign}₱${pesos}.${cents}`;
}

/** As formatPesos, without the centavos when there are none: ₱150,000. */
export function formatWholePesos(/** @type {number} */ centavos) {
  const text = formatPesos(centavos);
  return text.endsWith(".00") ? text.slice(0, -3) : text;
}

/**
 * The last four characters of an account's reference, as it is shown.
 * @param {string} accountReference
 */
export const lastFour = (accountReference) => accountReference.slice(-4);

/** A customer's first name, for the greeting. */
export const firstName = (/** @type {string} */ fullName) =>
  fullName.trim().split(/\s+/)[0] ?? fullName;

const STATUS_WORDS = {
  RECEIVED: "Received",
  STATEMENTS_NEEDED: "Bank statements needed",
  OFFER_READY: "Offer ready",
  SIGNED: "Signed",
  RELEASED: "Released",
  NOT_APPROVED: "Not approved",
};
const STATUS_SENTENCES = {
  RECEIVED: "We have your application and are looking at it.",
  STATEMENTS_NEEDED: "We need your recent bank statements to go on with your application.",
  OFFER_READY: "Your offer is ready for you to accept and sign.",
  SIGNED: "You have signed. The bank is preparing your loan.",
  RELEASED: "Your loan has been released to your account.",
  NOT_APPROVED: "We are not able to offer you this loan.",
};

/**
 * Where an application stands, in the page's words. A status the page does
 * not know yet is shown as it is, not hidden.
 * @param {string} borrowerStatus
 */
export const statusWords = (borrowerStatus) =>
  STATUS_WORDS[/** @type {keyof typeof STATUS_WORDS} */ (borrowerStatus)] ??
  borrowerStatus;

/** @param {string} borrowerStatus */
export const statusSentence = (borrowerStatus) =>
  STATUS_SENTENCES[
    /** @type {keyof typeof STATUS_SENTENCES} */ (borrowerStatus)
  ] ?? "";

/**
 * The terms the dashboard shows for an application: what was offered once
 * there is an offer, since that is what the borrower is asked to sign and
 * what is released; what was asked for until then. When the two differ (a
 * counter-offer), what was asked for is said beside it, so that neither
 * figure is taken for the other.
 * @param {{
 *   requestedAmountCentavos: number,
 *   requestedTenorMonths: number,
 *   offer?: { amountCentavos: number, tenorMonths: number } | null,
 * }} application
 * @returns {{ terms: string, asked: string | null }}
 */
export function termsOf(application) {
  const words = (/** @type {number} */ centavos, /** @type {number} */ months) =>
    `${formatPesos(centavos)} over ${months} months`;
  const asked = words(
    application.requestedAmountCentavos,
    application.requestedTenorMonths,
  );
  const offer = application.offer;
  if (
    !offer ||
    !Number.isSafeInteger(offer.amountCentavos) ||
    !Number.isSafeInteger(offer.tenorMonths)
  ) {
    return { terms: asked, asked: null };
  }
  const offered = words(offer.amountCentavos, offer.tenorMonths);
  return {
    terms: offered,
    asked: offered === asked ? null : `You asked for ${asked}.`,
  };
}

/**
 * The applications, other than the newest, whose offer still waits for the
 * borrower. The dashboard shows the newest application; without these, an
 * offer would have no way to be opened once a later application was made.
 * @template {{ borrowerStatus: string }} T
 * @param {T[]} applications newest first
 * @returns {T[]}
 */
export const otherOffersWaiting = (applications) =>
  applications
    .slice(1)
    .filter((application) => application.borrowerStatus === "OFFER_READY");

/**
 * A monthly rate from whole basis points, with integer arithmetic: 120 is
 * "1.20% a month".
 * @param {number} basisPoints
 */
export function rateText(basisPoints) {
  if (!Number.isSafeInteger(basisPoints) || basisPoints < 0) return "-";
  const whole = Math.trunc(basisPoints / 100);
  return `${whole}.${String(basisPoints % 100).padStart(2, "0")}% a month`;
}

/**
 * The instalments of an offer, as they are: all the same, or all but the
 * last, which takes what remains.
 * @param {{ instalments: number, regularInstalmentCentavos: number, lastInstalmentCentavos: number }} cost
 */
export function instalmentsText(cost) {
  const regular = formatPesos(cost.regularInstalmentCentavos);
  return cost.lastInstalmentCentavos === cost.regularInstalmentCentavos
    ? `${cost.instalments} instalments of ${regular}`
    : `${cost.instalments - 1} instalments of ${regular} and a last one of ${formatPesos(cost.lastInstalmentCentavos)}`;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * A calendar date as it is read: 2027-01-01 is "1 January 2027". The date
 * is a day, not a moment, so no time zone is applied to it.
 * @param {string} isoDate
 */
export function dateText(isoDate) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate ?? "");
  if (!parts) return "-";
  const month = MONTHS[Number(parts[2]) - 1];
  return month ? `${Number(parts[3])} ${month} ${parts[1]}` : "-";
}

/**
 * What a notification says.
 * @param {{ kind: string, reference: string, amountCentavos: number, accountReference?: string }} notification
 * @returns {{ title: string, text: string }}
 */
export function notificationWords(notification) {
  switch (notification.kind) {
    case "RECEIVED":
      return {
        title: "Application received",
        text: `${notification.reference}, for ${formatPesos(notification.amountCentavos)}.`,
      };
    case "STATEMENTS_NEEDED":
      return {
        title: "Bank statements needed",
        text: `${notification.reference}: we need your recent bank statements. Open your home screen to give them.`,
      };
    case "STATEMENTS_RECEIVED":
      return {
        title: "Statements received",
        text: `${notification.reference}: we have your bank statements and are looking at your application.`,
      };
    case "OFFER_READY":
      return {
        title: "Your offer is ready",
        text: `${notification.reference}: ${formatPesos(notification.amountCentavos)} is offered to you. Open it to accept and sign.`,
      };
    case "SIGNED":
      return {
        title: "Agreement signed",
        text: `${notification.reference}: you accepted the offer and signed. The bank is preparing your loan.`,
      };
    case "RELEASED":
      return {
        title: notification.accountReference
          ? `${formatPesos(notification.amountCentavos)} was released to your account ending ${lastFour(notification.accountReference)}`
          : `${formatPesos(notification.amountCentavos)} was released`,
        text: `${notification.reference}: your loan is booked.`,
      };
    default:
      return { title: notification.kind, text: notification.reference };
  }
}

/**
 * The notifications a person has not seen yet.
 * @template {{ id: string }} T
 * @param {T[]} notifications
 * @param {Iterable<string>} seenIds
 * @returns {T[]}
 */
export function unseen(notifications, seenIds) {
  const seen = new Set(seenIds);
  return notifications.filter((notification) => !seen.has(notification.id));
}

/**
 * The notifications that arrived since the last look: in `now` and not in
 * `before`. The first look of all announces nothing.
 * @template {{ id: string }} T
 * @param {T[] | null} before
 * @param {T[]} now
 * @returns {T[]}
 */
export function arrived(before, now) {
  if (before === null) return [];
  const known = new Set(before.map((notification) => notification.id));
  return now.filter((notification) => !known.has(notification.id));
}

/**
 * A safe-retry key: one for each visit to the Apply screen, sent with every
 * attempt from that visit, so that applying again after no answer can
 * never make a second application.
 * @param {() => string} [make]
 */
export const newKey = (make = () => crypto.randomUUID()) => `app-${make()}`;

/**
 * What the page says when a request fails. An outage and a timeout name
 * the service and say that trying again is safe; a refusal by lending is
 * shown in lending's own words.
 * @param {{ status: number, body?: any } | null} failure  null: no answer at all
 * @returns {{ title: string, lines: string[] }}
 */
export function failureWords(failure) {
  if (failure === null) {
    return {
      title: "The loan service did not answer",
      lines: [
        "We do not know whether your request went through.",
        "It is safe to try again: nothing will be done twice.",
      ],
    };
  }
  const service = capitalised(failure.body?.service ?? "service");
  if (failure.status === 503) {
    return {
      title: `${service} is unavailable (503)`,
      lines: ["Nothing was done.", "You can try again."],
    };
  }
  if (failure.status === 504) {
    return {
      title: `${service} did not answer (504)`,
      lines: [
        "We do not know whether your request went through.",
        "It is safe to try again: nothing will be done twice.",
      ],
    };
  }
  if (failure.status >= 500) {
    return {
      title: `${service} failed (${failure.status})`,
      lines: ["You can try again."],
    };
  }
  /** @type {string[]} */
  const details = (failure.body?.errors ?? []).flatMap(
    (/** @type {{ messages?: string[] }} */ error) => error.messages ?? [],
  );
  return {
    title: failure.body?.error ?? "The request was refused.",
    lines: details,
  };
}

/** @param {string} text */
const capitalised = (text) => `The ${text}`.replace(/^The the /i, "The ");

/**
 * Whether a failure is set at any of the services the page can set one at.
 * While one is, the page does not refresh by itself, so that the refresh
 * does not use the failure up.
 * @param {{ nextCall: string }[]} services
 */
export const anyFailureSet = (services) =>
  services.some((service) => service.nextCall !== "OK");

const NEXT_CALL_WORDS = {
  OK: "Answers normally",
  OUTAGE: "Next call: outage (503)",
  TIMEOUT: "Next call: timeout (no answer, 504)",
};
/** @param {string} nextCall */
export const nextCallWords = (nextCall) =>
  NEXT_CALL_WORDS[/** @type {keyof typeof NEXT_CALL_WORDS} */ (nextCall)] ??
  nextCall;

/**
 * A date and time as the page shows it, on the clock of the Philippines:
 * "1 Dec 2026, 10:00 AM". The parts are put together here, so that every
 * browser writes it the same way.
 * @param {string} iso
 */
export function formatWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Manila",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute} ${parts.dayPeriod}`;
}
