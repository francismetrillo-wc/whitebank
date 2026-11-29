// @ts-check
import { createServer } from "node:http";
import { CALL_BEHAVIOURS } from "./values.js";

/** The largest request body a service reads: 10 kB. */
const MAX_BODY_BYTES = 10 * 1024;
/** How long a call that is not to be answered is held before it is dropped. */
const HOLD_MS = 60_000;

/**
 * A refusal a handler makes on purpose.
 */
export class HttpError extends Error {
  /**
   * @param {number} status
   * @param {string} message
   * @param {Record<string, unknown>} [extra]
   */
  constructor(status, message, extra = {}) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.extra = extra;
  }
}

/**
 * @typedef {{
 *   params: Record<string, string>,
 *   query: URLSearchParams,
 *   body: unknown,
 *   headers: import("node:http").IncomingHttpHeaders,
 * }} Call
 * @typedef {{ status?: number, body: unknown }} Answer
 * @typedef {{
 *   method: "GET" | "POST" | "PUT",
 *   path: string,
 *   handle: (call: Call) => Answer | Promise<Answer>,
 *   exempt?: boolean,
 * }} Route
 */

/**
 * The header a caller puts on a read made only to show a screen. Node
 * gives header names in lower case.
 */
export const READ_FOR_DISPLAY = "x-read-for-display";

/**
 * One simulated service.
 *
 * It answers in JSON and names itself, and the mode `simulated`, in every
 * answer. `GET /health` and `GET` or `PUT /control` are built in. The
 * control sets how the next call is answered: normally, with an outage
 * (503 at once, nothing done), or with a timeout (the work is done and no
 * answer is given). The setting is used up by exactly one call; health,
 * the control and any route marked `exempt` do not use it (ADR-005 R7).
 *
 * Nor does a read made only to show a screen: a `GET` that carries the
 * header `X-Read-For-Display: 1`. A failure is set for a step, and a
 * screen that refreshes itself is not one. The same route can serve a
 * screen and a step, so it is the caller that says which this is. Only a
 * `GET` can be marked: a request that changes something is a step.
 *
 * @param {{
 *   name: string,
 *   provider: string,
 *   routes: Route[],
 *   allowOrigin?: string,
 *   holdMs?: number,
 * }} options
 */
export function createService({ name, provider, routes, allowOrigin, holdMs }) {
  /** @type {(typeof CALL_BEHAVIOURS)[number]} */
  let nextCall = "OK";
  const label = { provider, mode: "simulated" };

  /** @type {Route[]} */
  const all = [
    {
      method: "GET",
      path: "/health",
      exempt: true,
      handle: () => ({ body: { status: "ok", service: name } }),
    },
    {
      method: "GET",
      path: "/control",
      exempt: true,
      handle: () => ({ body: { service: name, nextCall } }),
    },
    {
      method: "PUT",
      path: "/control",
      exempt: true,
      handle: ({ body }) => {
        const wanted = isRecord(body) ? body.nextCall : undefined;
        if (!CALL_BEHAVIOURS.includes(/** @type {never} */ (wanted))) {
          throw new HttpError(
            400,
            "nextCall must be one of OK, OUTAGE and TIMEOUT.",
          );
        }
        nextCall = /** @type {(typeof CALL_BEHAVIOURS)[number]} */ (wanted);
        return { body: { service: name, nextCall } };
      },
    },
    ...routes,
  ];

  const server = createServer((request, response) => {
    void answer(request, response).catch(() => {
      // A fault of the service itself. Nothing of the request is logged.
      send(response, 500, { error: "The service failed." });
    });
  });

  /**
   * @param {import("node:http").IncomingMessage} request
   * @param {import("node:http").ServerResponse} response
   */
  async function answer(request, response) {
    if (allowOrigin) {
      response.setHeader("Access-Control-Allow-Origin", allowOrigin);
      response.setHeader("Vary", "Origin");
      if (request.method === "OPTIONS") {
        response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT");
        response.setHeader(
          "Access-Control-Allow-Headers",
          "Content-Type, Idempotency-Key",
        );
        response.setHeader("Access-Control-Max-Age", "600");
        response.writeHead(204).end();
        return;
      }
    }

    const address = new URL(request.url ?? "/", "http://service");
    const path = address.pathname;
    const onPath = all
      .map((route) => ({ route, params: match(route.path, path) }))
      .filter((found) => found.params !== null);
    if (onPath.length === 0) {
      return send(response, 404, { error: "There is no such route." });
    }
    const found = onPath.find(({ route }) => route.method === request.method);
    if (!found) {
      return send(response, 405, { error: "This method is not allowed here." });
    }

    // How this call is to be answered, used up as it is read.
    const exempt =
      found.route.exempt === true ||
      (request.method === "GET" &&
        request.headers[READ_FOR_DISPLAY] === "1");
    const behaviour = exempt ? "OK" : nextCall;
    if (!exempt) nextCall = "OK";
    if (behaviour === "OUTAGE") {
      // An outage: nothing is done.
      return send(response, 503, {
        error: `The ${name} is unavailable.`,
        service: name,
      });
    }

    /** @type {{ status: number, body: unknown }} */
    let result;
    try {
      const body = await readJson(request);
      const made = await found.route.handle({
        params: /** @type {Record<string, string>} */ (found.params),
        // What follows the "?" of the address, for a route that reads it.
        query: address.searchParams,
        body,
        headers: request.headers,
      });
      result = { status: made.status ?? 200, body: made.body };
    } catch (error) {
      if (!(error instanceof HttpError)) throw error;
      result = {
        status: error.status,
        body: { error: error.message, ...error.extra },
      };
    }

    if (behaviour === "TIMEOUT") {
      // A timeout: the work was done, and the answer is lost (ADR-004 R8).
      // The call is held, unanswered, until the caller gives up.
      const timer = setTimeout(() => response.destroy(), holdMs ?? HOLD_MS);
      timer.unref();
      response.on("close", () => clearTimeout(timer));
      return;
    }
    send(response, result.status, result.body);
  }

  /**
   * @param {import("node:http").ServerResponse} response
   * @param {number} status
   * @param {unknown} body
   */
  function send(response, status, body) {
    if (response.headersSent || response.destroyed) return;
    const labelled = isRecord(body) ? { ...body, provider: label } : body;
    response
      .writeHead(status, { "Content-Type": "application/json; charset=utf-8" })
      .end(JSON.stringify(labelled));
  }

  return {
    server,
    name,
    /**
     * The failure control, for a service that offers it through a route of
     * its own as well as through /control.
     */
    control: {
      get: () => nextCall,
      /** @param {unknown} wanted */
      set: (wanted) => {
        if (!CALL_BEHAVIOURS.includes(/** @type {never} */ (wanted))) {
          throw new HttpError(
            400,
            "nextCall must be one of OK, OUTAGE and TIMEOUT.",
          );
        }
        nextCall = /** @type {(typeof CALL_BEHAVIOURS)[number]} */ (wanted);
        return nextCall;
      },
    },
    /**
     * Starts listening, and answers with the port it got.
     * @param {number} [port]
     * @param {string} [host]
     * @returns {Promise<number>}
     */
    listen: (port = 0, host = "127.0.0.1") =>
      new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, host, () => {
          const address = server.address();
          resolve(typeof address === "object" && address ? address.port : port);
        });
      }),
    /** @returns {Promise<void>} */
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

/**
 * Starts a service as a process: on PORT, on every address of the
 * container, and says so in one line a starter can read.
 * @param {ReturnType<typeof createService>} service
 */
export async function startFromEnvironment(service) {
  const port = await service.listen(
    Number(process.env.PORT ?? 0),
    process.env.HOST ?? "0.0.0.0",
  );
  console.log(`${service.name} listening on ${port}`);
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => void service.close().then(() => process.exit(0)));
  }
}

/**
 * The parameters of a path such as /customers/:reference, or null when the
 * path is another.
 * @param {string} pattern
 * @param {string} path
 * @returns {Record<string, string> | null}
 */
function match(pattern, path) {
  const wanted = pattern.split("/");
  const given = path.split("/");
  if (wanted.length !== given.length) return null;
  /** @type {Record<string, string>} */
  const params = {};
  for (let index = 0; index < wanted.length; index += 1) {
    const part = wanted[index];
    if (part.startsWith(":")) {
      if (given[index] === "") return null;
      try {
        params[part.slice(1)] = decodeURIComponent(given[index]);
      } catch {
        return null;
      }
    } else if (part !== given[index]) {
      return null;
    }
  }
  return params;
}

/**
 * The request's body as JSON. No body is `undefined`. A body that is not
 * JSON, or is over 10 kB, is refused.
 * @param {import("node:http").IncomingMessage} request
 * @returns {Promise<unknown>}
 */
async function readJson(request) {
  /** @type {Buffer[]} */
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new HttpError(400, "The request body is larger than 10 kB.");
    }
    chunks.push(chunk);
  }
  if (size === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "The request body is not JSON.");
  }
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
