// @ts-check
/**
 * What the tests of a simulated service share: start it on a free port,
 * call it, and stop it. Not used by a running service.
 */

/**
 * Starts a service on a free port.
 * @param {{ listen: (port?: number) => Promise<number>, close: () => Promise<void> }} service
 */
export async function started(service) {
  const port = await service.listen(0);
  const base = `http://127.0.0.1:${port}`;

  /**
   * @param {string} method
   * @param {string} path
   * @param {unknown} [body]
   * @param {{ waitMs?: number, raw?: string, headers?: Record<string, string> }} [options]
   * @returns {Promise<{ status: number, body: any, headers: Headers }>}
   */
  const call = async (method, path, body, options = {}) => {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(body !== undefined || options.raw !== undefined
          ? { "Content-Type": "application/json" }
          : {}),
        ...options.headers,
      },
      body: options.raw ?? (body === undefined ? undefined : JSON.stringify(body)),
      signal: options.waitMs ? AbortSignal.timeout(options.waitMs) : undefined,
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? JSON.parse(text) : undefined,
      headers: response.headers,
    };
  };

  return {
    base,
    port,
    get: (/** @type {string} */ path) => call("GET", path),
    /** A read made only to show a screen: it uses up no failure. */
    getForDisplay: (/** @type {string} */ path) =>
      call("GET", path, undefined, { headers: { "X-Read-For-Display": "1" } }),
    post: (/** @type {string} */ path, /** @type {unknown} */ body) =>
      call("POST", path, body),
    put: (/** @type {string} */ path, /** @type {unknown} */ body) =>
      call("PUT", path, body),
    call,
    /** Sets how the next call is answered. */
    setNextCall: (/** @type {string} */ nextCall) =>
      call("PUT", "/control", { nextCall }),
    /**
     * A call that is expected to get no answer: true when the caller gave
     * up after `waitMs` with nothing received.
     * @param {string} method
     * @param {string} path
     * @param {unknown} [body]
     * @param {number} [waitMs]
     */
    unanswered: async (method, path, body, waitMs = 1000) => {
      try {
        await call(method, path, body, { waitMs });
        return false;
      } catch (error) {
        return error instanceof Error && error.name === "TimeoutError";
      }
    },
    stop: () => service.close(),
  };
}
