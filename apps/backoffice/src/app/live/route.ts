import { openApiStream } from "@/lib/api";
import { readSessionToken } from "@/lib/session";

/**
 * The console's relay of the lending API's stream of changes (edition 2.0).
 *
 * The browser never calls the API and holds no token for it. It opens this
 * address, on the console's own origin, with its session cookie; the
 * console's server adds the token and passes the API's stream on as it
 * comes. What the stream carries is "something changed" and nothing about
 * what, so it tells a user nothing their role may not see.
 *
 * A refusal by the API is passed on as its status with no body: a session
 * it no longer accepts (401), a caller it does not admit (403), or no such
 * route because the system is edition 1.0 (404). Anything else, an API
 * that cannot be reached included, is answered 502. The browser's
 * EventSource gives up on any of these; the console's component then tries
 * again now and then (src/components/live-updates.tsx).
 */
export async function GET(request: Request): Promise<Response> {
  const token = await readSessionToken();
  if (!token) return new Response(null, { status: 401 });

  let upstream: Response;
  try {
    // Ended with the browser's own request: a closed tab closes the
    // stream at the API too.
    upstream = await openApiStream("/api/changes", token, request.signal);
  } catch {
    return new Response(null, { status: 502 });
  }
  if (!upstream.ok || !upstream.body) {
    await upstream.body?.cancel().catch(() => undefined);
    return new Response(null, {
      status: [401, 403, 404].includes(upstream.status) ? upstream.status : 502,
    });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      // Not stored, and not transformed: a layer that compressed the
      // answer would hold events back until it had enough of them.
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
