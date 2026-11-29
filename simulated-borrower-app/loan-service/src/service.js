// @ts-check
import { createService, HttpError, READ_FOR_DISPLAY } from "@whitebank/sim-kit";
import { notificationsOf } from "./notifications.js";
import { ask } from "./upstream.js";

export const SIMULATED_LOAN_SERVICE = "simulated-loan-service";

/**
 * The loan microservice: the borrower's app's own backend (ADR-005 R9).
 *
 * The page talks to this service and to nothing else. This service talks
 * to three systems: the customer profile service, for who the customer is
 * and what is on file; the e-signature service; and lending, as the
 * channel identity, with a credential that is held here and never sent to
 * a browser.
 *
 * It holds no lending rule. It does not know the product's limits, which
 * consents are required, or what an application needs to be complete: it
 * sends lending what the borrower chose, with the income and obligations
 * the customer profile service holds, and relays lending's answer with its
 * status and its sentence. An amount lending would refuse is sent, and
 * refused there.
 *
 * The borrower's sign-in is simulated: a request names the customer it
 * acts as, and is believed. That is a limit of the simulation, stated in
 * ADR-005, and nothing in lending relies on it.
 *
 * @param {{
 *   lendingUrl: string,
 *   customerProfileUrl: string,
 *   eSignatureUrl: string,
 *   channelKey: string,
 *   appOrigin: string,
 *   upstreamWaitMs?: number,
 *   lendingWaitMs?: number,
 *   holdMs?: number,
 * }} options
 */
export function createLoanService({
  lendingUrl,
  customerProfileUrl,
  eSignatureUrl,
  channelKey,
  appOrigin,
  upstreamWaitMs = 3_000,
  lendingWaitMs = 15_000,
  holdMs,
}) {
  /** The other services whose failure control the page may set. */
  const controlled = {
    "customer-profile": {
      label: "Customer profile service",
      url: customerProfileUrl,
    },
    "e-signature": { label: "E-signature service", url: eSignatureUrl },
  };
  const OWN = "loan-service";

  /**
   * A read made only to show the page something. A simulated service
   * answers it without using up a failure set for a step (ADR-005 R7): a
   * page that refreshes itself is not a step, whichever page it is.
   */
  const FOR_DISPLAY = { headers: { [READ_FOR_DISPLAY]: "1" } };

  /**
   * @param {string} path
   * @param {{ method?: string, body?: unknown, headers?: Record<string, string> }} [call]
   */
  const askProfile = (path, call = {}) =>
    ask({
      name: "customer profile service",
      url: customerProfileUrl + path,
      waitMs: upstreamWaitMs,
      ...call,
    });

  /**
   * @param {string} path
   * @param {{ method?: string, body?: unknown }} [call]
   */
  const askESignature = (path, call = {}) =>
    ask({
      name: "e-signature service",
      url: eSignatureUrl + path,
      waitMs: upstreamWaitMs,
      ...call,
    });

  /**
   * Calls lending as the channel identity.
   * @param {string} path
   * @param {{ method?: string, body?: unknown, headers?: Record<string, string> }} [call]
   */
  const askLending = (path, call = {}) =>
    ask({
      name: "lending system",
      url: lendingUrl + path,
      waitMs: lendingWaitMs,
      ...call,
      headers: { ...call.headers, Authorization: `Bearer ${channelKey}` },
    });

  /**
   * The customer as the profile service holds them, or the refusal to
   * relay: a customer it does not know is not found here either.
   * @param {string} customerReference
   * @param {{ headers?: Record<string, string> }} [call]
   */
  const profileOf = async (customerReference, call = {}) => {
    const answer = await askProfile(
      `/customers/${encodeURIComponent(customerReference)}`,
      call,
    );
    if (answer.status === 404) {
      throw new HttpError(404, "There is no customer with this reference.");
    }
    if (answer.status !== 200) {
      throw new HttpError(502, "The customer profile service failed.", {
        service: "customer profile service",
      });
    }
    return answer.body;
  };

  /**
   * Lending's answer, as the page is given it: the same status, and for a
   * refusal lending's own sentence and the fields it names.
   * @param {{ status: number, body: any }} answer
   */
  const relayed = (answer) => {
    if (answer.status < 400) return answer;
    throw new HttpError(
      answer.status,
      answer.body?.detail ?? "The lending system refused the request.",
      {
        type: answer.body?.type,
        errors: answer.body?.errors,
        service: "lending system",
      },
    );
  };

  const service = createService({
    name: "loan service",
    provider: SIMULATED_LOAN_SERVICE,
    allowOrigin: appOrigin,
    holdMs,
    routes: [
      {
        // Who the person using the page may act as. Read to show the
        // page, so it uses up no failure, here or at the profile service.
        method: "GET",
        path: "/customers",
        exempt: true,
        handle: async () => {
          const answer = await askProfile("/customers", FOR_DISPLAY);
          if (answer.status !== 200 || !Array.isArray(answer.body?.customers)) {
            throw new HttpError(502, "The customer profile service failed.", {
              service: "customer profile service",
            });
          }
          return { body: { customers: answer.body.customers } };
        },
      },
      {
        // Everything the dashboard shows, as of one request: the account
        // from the profile service, the applications from lending. The
        // page asks for it every few seconds, and so may any other open
        // page: it uses up no failure, here or at the profile service.
        method: "GET",
        path: "/customers/:customer/dashboard",
        exempt: true,
        handle: async ({ params }) => {
          const profile = await profileOf(params.customer, FOR_DISPLAY);
          const listed = relayed(
            await askLending(
              `/api/channel/customers/${encodeURIComponent(params.customer)}/applications`,
            ),
          );
          return {
            body: {
              customer: {
                customerReference: profile.customerReference,
                fullName: profile.fullName,
              },
              account: profile.account,
              applications: listed.body,
              notifications: notificationsOf(listed.body),
            },
          };
        },
      },
      {
        // Sends an application to lending for this customer. What the
        // borrower chose comes from the page. The income and obligations
        // come from the profile service, read now, never from the page.
        method: "POST",
        path: "/customers/:customer/applications",
        handle: async ({ params, body, headers }) => {
          const chosen = /** @type {Record<string, unknown>} */ (
            typeof body === "object" && body !== null ? body : {}
          );
          const profile = await profileOf(params.customer);
          const key = headers["idempotency-key"];
          const answer = relayed(
            await askLending("/api/channel/applications", {
              method: "POST",
              headers:
                typeof key === "string" ? { "Idempotency-Key": key } : {},
              body: {
                customerReference: profile.customerReference,
                requestedAmountCentavos: chosen.requestedAmountCentavos,
                requestedTenorMonths: chosen.requestedTenorMonths,
                declaredMonthlyIncomeCentavos: profile.monthlyIncomeCentavos,
                monthlyObligationsCentavos: profile.monthlyObligationsCentavos,
                consentCreditBureau: chosen.consentCreditBureau,
                consentDataProcessing: chosen.consentDataProcessing,
                consentTerms: chosen.consentTerms,
              },
            }),
          );
          return { status: answer.status, body: { application: answer.body } };
        },
      },
      {
        // The borrower accepts the offer and signs. The signature is
        // recorded at the e-signature service, for the customer the page
        // acts as; then lending is told. Lending does not take this
        // service's word for it: it asks the e-signature service itself.
        //
        // Both steps are safe to repeat: the e-signature service returns
        // the signature it has, and lending answers an accepted offer as
        // it stands.
        method: "POST",
        path: "/customers/:customer/applications/:application/offer/acceptance",
        handle: async ({ params }) => {
          // The offer is looked up among this customer's applications, as
          // lending lists them: the page says which application, never
          // which envelope, and a customer can sign only their own.
          const listed = relayed(
            await askLending(
              `/api/channel/customers/${encodeURIComponent(params.customer)}/applications`,
            ),
          );
          const application = /** @type {any[]} */ (listed.body).find(
            (one) => one.id === params.application,
          );
          if (!application) {
            throw new HttpError(404, "There is no such application of yours.");
          }
          if (application.offer && !application.offer.acceptedAt) {
            const signed = await askESignature(
              `/envelopes/${encodeURIComponent(application.offer.agreement.envelopeReference)}/signature`,
              { method: "POST", body: { signerReference: params.customer } },
            );
            if (signed.status !== 200 && signed.status !== 201) {
              throw new HttpError(
                signed.status === 422 ? 422 : 502,
                signed.body?.error ?? "The e-signature service refused the signature.",
                { service: "e-signature service" },
              );
            }
          }
          // With no offer, or one accepted before, lending says what is so.
          const answer = relayed(
            await askLending(
              `/api/channel/applications/${encodeURIComponent(params.application)}/offer/acceptance`,
              { method: "POST" },
            ),
          );
          return { status: answer.status, body: { application: answer.body } };
        },
      },
      {
        // The borrower gives the bank statements lending asked for. The
        // service decides nothing: it names the customer, as it does for
        // every relay, and relays lending's status and body. Lending
        // answers a repeat as the application stands, so pressing again
        // after no answer is safe.
        method: "POST",
        path: "/customers/:customer/applications/:application/statements",
        handle: async ({ params }) => {
          const answer = relayed(
            await askLending(
              `/api/channel/applications/${encodeURIComponent(params.application)}/statements`,
              {
                method: "POST",
                body: { customerReference: params.customer },
              },
            ),
          );
          return { status: answer.status, body: { application: answer.body } };
        },
      },
      {
        // How this service and the two it calls will answer their next
        // call. Reading it uses no failure up.
        method: "GET",
        path: "/simulation",
        exempt: true,
        handle: async () => {
          const others = await Promise.all(
            Object.entries(controlled).map(async ([id, other]) => {
              const answer = await ask({
                name: other.label.toLowerCase(),
                url: `${other.url}/control`,
                waitMs: upstreamWaitMs,
              });
              return { id, label: other.label, nextCall: answer.body.nextCall };
            }),
          );
          return {
            body: {
              services: [
                {
                  id: OWN,
                  label: "Loan service",
                  nextCall: service.control.get(),
                },
                ...others,
              ],
            },
          };
        },
      },
      {
        method: "PUT",
        path: "/simulation/:service",
        exempt: true,
        handle: async ({ params, body }) => {
          const wanted =
            typeof body === "object" && body !== null
              ? /** @type {Record<string, unknown>} */ (body).nextCall
              : undefined;
          if (params.service === OWN) {
            return {
              body: {
                id: OWN,
                label: "Loan service",
                nextCall: service.control.set(wanted),
              },
            };
          }
          // The name is a caller's text: it is looked up as an own entry,
          // so that "constructor" is no service.
          if (!Object.hasOwn(controlled, params.service)) {
            throw new HttpError(404, "There is no service with this name here.");
          }
          const other =
            controlled[/** @type {keyof typeof controlled} */ (params.service)];
          const answer = await ask({
            name: other.label.toLowerCase(),
            url: `${other.url}/control`,
            method: "PUT",
            body: { nextCall: wanted },
            waitMs: upstreamWaitMs,
          });
          if (answer.status !== 200) {
            throw new HttpError(answer.status, answer.body?.error ?? "Refused.");
          }
          return {
            body: {
              id: params.service,
              label: other.label,
              nextCall: answer.body.nextCall,
            },
          };
        },
      },
    ],
  });
  return service;
}
