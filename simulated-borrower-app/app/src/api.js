// @ts-check
/**
 * The page's calls to its own backend, the loan microservice. There is no
 * other address in the page: not lending's, and not any other service's.
 */

/**
 * @param {{ loanServiceUrl: string, requestTimeoutMs: number }} config
 */
export function createApi(config) {
  /**
   * Calls the loan microservice.
   *
   * Resolves with the answer when it is one the page asked for (2xx).
   * Rejects with `{ status, body }` for a refusal or a failure the service
   * reported, and with `null` when there was no answer at all: the service
   * could not be reached, or stayed silent until the page gave up.
   *
   * @param {string} method
   * @param {string} path
   * @param {{ body?: unknown, headers?: Record<string, string> }} [options]
   * @returns {Promise<any>}
   */
  async function call(method, path, options = {}) {
    let response;
    let body;
    try {
      response = await fetch(config.loanServiceUrl + path, {
        method,
        headers: {
          ...(options.body === undefined
            ? {}
            : { "Content-Type": "application/json" }),
          ...options.headers,
        },
        body:
          options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: AbortSignal.timeout(config.requestTimeoutMs),
      });
      const text = await response.text();
      body = text ? JSON.parse(text) : undefined;
    } catch {
      throw null;
    }
    if (!response.ok) throw { status: response.status, body };
    return body;
  }

  const customer = (/** @type {string} */ reference) =>
    `/customers/${encodeURIComponent(reference)}`;

  return {
    customers: () => call("GET", "/customers"),
    dashboard: (/** @type {string} */ reference) =>
      call("GET", `${customer(reference)}/dashboard`),
    /**
     * @param {string} reference
     * @param {Record<string, unknown>} chosen
     * @param {string} key the safe-retry key of this visit to the Apply screen
     */
    apply: (reference, chosen, key) =>
      call("POST", `${customer(reference)}/applications`, {
        body: chosen,
        headers: { "Idempotency-Key": key },
      }),
    /**
     * The borrower accepts the offer of one of their applications and signs.
     * @param {string} reference
     * @param {string} applicationId
     */
    acceptOffer: (reference, applicationId) =>
      call(
        "POST",
        `${customer(reference)}/applications/${encodeURIComponent(applicationId)}/offer/acceptance`,
      ),
    /**
     * The borrower gives the bank statements lending asked for.
     * @param {string} reference
     * @param {string} applicationId
     */
    giveStatements: (reference, applicationId) =>
      call(
        "POST",
        `${customer(reference)}/applications/${encodeURIComponent(applicationId)}/statements`,
      ),
    simulation: () => call("GET", "/simulation"),
    /** @param {string} service @param {string} nextCall */
    setNextCall: (service, nextCall) =>
      call("PUT", `/simulation/${encodeURIComponent(service)}`, {
        body: { nextCall },
      }),
  };
}
