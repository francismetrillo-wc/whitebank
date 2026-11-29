// @ts-check

/**
 * @typedef {{
 *   id: string,
 *   reference: string,
 *   borrowerStatus: string,
 *   requestedAmountCentavos: number,
 *   requestedTenorMonths: number,
 *   submittedAt: string,
 *   statements?: {
 *     months: number,
 *     requestedAt: string,
 *     receivedAt: string | null,
 *   } | null,
 *   offer?: {
 *     amountCentavos: number,
 *     preparedAt: string,
 *     acceptedAt: string | null,
 *   } | null,
 *   loan?: {
 *     release: {
 *       amountCentavos: number,
 *       receivingAccountReference: string | null,
 *       releasedAt: string,
 *     },
 *   } | null,
 * }} BorrowerApplication
 * @typedef {{
 *   id: string,
 *   kind: "RECEIVED" | "STATEMENTS_NEEDED" | "STATEMENTS_RECEIVED" | "OFFER_READY" | "SIGNED" | "RELEASED",
 *   applicationId: string,
 *   reference: string,
 *   amountCentavos: number,
 *   at: string,
 *   accountReference?: string,
 * }} Notification
 */

/**
 * What a customer is to be told, worked out from where the customer's
 * applications stand, newest first. Nothing is stored: a notification is a
 * fact lending already holds (an application was received at a time, its
 * offer was prepared at a time, it was accepted at a time, its funds were
 * released at a time), so the list is
 * the same after a restart, and for every screen that asks. Each has an id
 * that never changes, so that a page can remember which it has shown.
 *
 * The words are the page's. This gives the facts.
 *
 * @param {BorrowerApplication[]} applications
 * @returns {Notification[]}
 */
export function notificationsOf(applications) {
  /** @type {Notification[]} */
  const notifications = [];
  for (const application of applications) {
    /**
     * @param {Notification["kind"]} kind
     * @param {string} at
     * @param {number} amountCentavos
     * @param {string | null} [accountReference]
     */
    const tell = (kind, at, amountCentavos, accountReference) =>
      notifications.push({
        id: `${application.id}:${kind.toLowerCase()}`,
        kind,
        applicationId: application.id,
        reference: application.reference,
        amountCentavos,
        at,
        ...(accountReference ? { accountReference } : {}),
      });
    tell("RECEIVED", application.submittedAt, application.requestedAmountCentavos);
    // Asked for when lending asked, received when lending recorded them.
    const statements = application.statements;
    if (statements) {
      tell("STATEMENTS_NEEDED", statements.requestedAt, application.requestedAmountCentavos);
      if (statements.receivedAt) {
        tell("STATEMENTS_RECEIVED", statements.receivedAt, application.requestedAmountCentavos);
      }
    }
    const offer = application.offer;
    if (offer) {
      // The amount of an offer is the approved one, which can be less than
      // what was asked for.
      tell("OFFER_READY", offer.preparedAt, offer.amountCentavos);
      if (offer.acceptedAt) tell("SIGNED", offer.acceptedAt, offer.amountCentavos);
    }
    const release = application.loan?.release;
    if (release) {
      // The amount and the account are the release's own, as lending
      // stored them.
      tell(
        "RELEASED",
        release.releasedAt,
        release.amountCentavos,
        release.receivingAccountReference,
      );
    }
  }
  // Newest first; of two at the same moment, the later step first.
  const order = {
    RECEIVED: 0,
    STATEMENTS_NEEDED: 1,
    STATEMENTS_RECEIVED: 2,
    OFFER_READY: 3,
    SIGNED: 4,
    RELEASED: 5,
  };
  return notifications.sort((a, b) =>
    a.at === b.at ? order[b.kind] - order[a.kind] : a.at < b.at ? 1 : -1,
  );
}
