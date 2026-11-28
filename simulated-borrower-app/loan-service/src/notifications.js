// @ts-check

/**
 * @typedef {{
 *   id: string,
 *   reference: string,
 *   borrowerStatus: string,
 *   requestedAmountCentavos: number,
 *   requestedTenorMonths: number,
 *   submittedAt: string,
 * }} BorrowerApplication
 * @typedef {{
 *   id: string,
 *   kind: "RECEIVED",
 *   applicationId: string,
 *   reference: string,
 *   amountCentavos: number,
 *   at: string,
 * }} Notification
 */

/**
 * What a customer is to be told, worked out from where the customer's
 * applications stand, newest first. Nothing is stored: a notification is a
 * fact lending already holds (an application was received at a time), so
 * the list is the same after a restart, and for every screen that asks.
 * Each has an id that never changes, so that a page can remember which it
 * has shown.
 *
 * The words are the page's. This gives the facts.
 *
 * @param {BorrowerApplication[]} applications
 * @returns {Notification[]}
 */
export function notificationsOf(applications) {
  /** @type {Notification[]} */
  const notifications = applications.map((application) => ({
    id: `${application.id}:received`,
    kind: "RECEIVED",
    applicationId: application.id,
    reference: application.reference,
    amountCentavos: application.requestedAmountCentavos,
    at: application.submittedAt,
  }));
  return notifications.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}
