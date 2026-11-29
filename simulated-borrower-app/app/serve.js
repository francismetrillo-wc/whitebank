// @ts-check
/**
 * Serves the page: a handful of files, and nothing else. Node's standard
 * library only.
 *
 *   PORT                      where to listen (4002)
 *   LOAN_SERVICE_PUBLIC_URL   where the browser finds the loan microservice
 *   PAGE_TIMEOUT_MS           how long the page waits for it (18000)
 *   PREPARE_LOAN_SERVICE_URL  where this server finds the loan
 *                             microservice, to send the one application
 *                             the demonstration starts with (prepare.js).
 *                             Unset: nothing is sent.
 *
 * The page is given one address, the loan microservice's, and its content
 * security policy lets it connect there and nowhere else: it cannot call
 * lending, or any other service, even by mistake.
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { prepareIfAsked } from "./prepare.js";

const root = fileURLToPath(new URL(".", import.meta.url));
const loanServiceUrl =
  process.env.LOAN_SERVICE_PUBLIC_URL ?? "http://localhost:4003";
// Longer than the loan microservice waits for lending (15 seconds), so
// that a slow answer is reported by the service that knows what happened,
// not by the page as "no answer".
const requestTimeoutMs = Number(process.env.PAGE_TIMEOUT_MS ?? 18_000);

/**
 * What became of the application prepared at start (prepare.js), as the
 * health answer gives it: "not asked", "pending", "made", "already there"
 * or "not made". A word and nothing else: no customer, no reference.
 */
let preparedApplication = "not asked";
const PREPARED_WORDS = {
  NOT_ASKED: "not asked",
  MADE: "made",
  ALREADY_THERE: "already there",
  NOT_MADE: "not made",
};

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

/** What the browser may fetch, and from which folder. */
const FILES = {
  "/": ["public", "index.html"],
  "/index.html": ["public", "index.html"],
  "/styles.css": ["public", "styles.css"],
  "/app.js": ["src", "app.js"],
  "/logic.js": ["src", "logic.js"],
  "/api.js": ["src", "api.js"],
  "/views.js": ["src", "views.js"],
};

const HEADERS = {
  "Content-Security-Policy": [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    `connect-src ${new URL(loanServiceUrl).origin}`,
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; "),
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store",
};

export const server = createServer((request, response) => {
  const path = new URL(request.url ?? "/", "http://page").pathname;
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, HEADERS).end();
    return;
  }
  if (path === "/health") {
    response
      .writeHead(200, { ...HEADERS, "Content-Type": "application/json" })
      .end(
        JSON.stringify({
          status: "ok",
          service: "borrower's app (simulated)",
          preparedApplication,
        }),
      );
    return;
  }
  if (path === "/config.js") {
    // The one thing the page is told: where its own backend is. No
    // credential is here, or anywhere the browser can reach.
    response
      .writeHead(200, { ...HEADERS, "Content-Type": TYPES[".js"] })
      .end(
        `export const CONFIG = ${JSON.stringify({ loanServiceUrl, requestTimeoutMs })};\n`,
      );
    return;
  }
  const parts = FILES[/** @type {keyof typeof FILES} */ (path)];
  const file = parts ? normalize(join(root, ...parts)) : null;
  if (!file || !existsSync(file) || !statSync(file).isFile()) {
    response
      .writeHead(404, { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" })
      .end("Not found");
    return;
  }
  response.writeHead(200, {
    ...HEADERS,
    "Content-Type": TYPES[/** @type {keyof typeof TYPES} */ (extname(file))],
  });
  if (request.method === "HEAD") response.end();
  else createReadStream(file).pipe(response);
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4002);
  server.listen(port, process.env.HOST ?? "0.0.0.0", () => {
    console.log(`borrower's app (simulated) listening on ${port}`);
  });
  // Not awaited, and it never throws: the page is served meanwhile, and
  // whether or not the application could be made. The health answer says
  // which, so that whoever started the stack can know without the log.
  if (process.env.PREPARE_LOAN_SERVICE_URL) preparedApplication = "pending";
  void prepareIfAsked(process.env).then((outcome) => {
    preparedApplication = PREPARED_WORDS[outcome];
  });
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => server.close(() => process.exit(0)));
  }
}
