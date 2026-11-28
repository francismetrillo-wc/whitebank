// @ts-check

/**
 * @typedef {{
 *   id: string,
 *   reference: string,
 *   borrowerStatus: string,
 *   requestedAmountCentavos: number,
 *   requestedTenorMonths: number,
 *   submittedAt: string,
 *   offer?: {
 *     amountCentavos: number,
 *     preparedAt: string,
 *     acceptedAt: string | null,
 *   } | null,
 * }} BorrowerApplication
 * @typedef {{
 *   id: string,
 *   kind: "RECEIVED" | "OFFER_READY" | "SIGNED",
 *   applicationId: string,
 *   reference: string,
 *   amountCentavos: number,
 *   at: string,
 * }} Notification
 */

/**
 * What a customer is to be told, worked out from where the customer's
 * applications stand, newest first. Nothing is stored: a notification is a
 * fact lending already holds (an application was received at a time, its
 * offer was prepared at a time, it was accepted at a time), so the list is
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
     */
    const tell = (kind, at, amountCentavos) =>
      notifications.push({
        id: `${application.id}:${kind.toLowerCase()}`,
        kind,
        applicationId: application.id,
        reference: application.reference,
        amountCentavos,
        at,
      });
    tell("RECEIVED", application.submittedAt, application.requestedAmountCentavos);
    const offer = application.offer;
    if (offer) {
      // The amount of an offer is the approved one, which can be less than
      // what was asked for.
      tell("OFFER_READY", offer.preparedAt, offer.amountCentavos);
      if (offer.acceptedAt) tell("SIGNED", offer.acceptedAt, offer.amountCentavos);
    }
  }
  // Newest first; of two at the same moment, the later step first.
  const order = { RECEIVED: 0, OFFER_READY: 1, SIGNED: 2 };
  return notifications.sort((a, b) =>
    a.at === b.at ? order[b.kind] - order[a.kind] : a.at < b.at ? 1 : -1,
  );
}
