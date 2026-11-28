import { ProviderUnavailableError } from '@whitebank/contracts';

/**
 * One call to a simulated service that runs outside lending (ADR-005 R6).
 *
 * What happened is turned into what lending already understands, so that
 * nothing above an adapter knows a service is reached over HTTP:
 *
 * - status 503, or no connection at all: the service is unavailable, an
 *   OUTAGE, and did nothing;
 * - no answer before the deadline: a TIMEOUT. The service may have done
 *   the work (ADR-004 R8);
 * - any other answer is returned, with its status, for the adapter to
 *   read. An adapter throws on one it cannot use, which `askProvider`
 *   records as an ERROR and never as an answer.
 *
 * The address is a service of this repository, set in the configuration.
 * No real provider is ever called.
 */
export async function callOutside(
  provider: string,
  url: string,
  options: { method?: 'GET' | 'POST'; body?: unknown; waitMs: number },
): Promise<{ status: number; body: unknown }> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(url, {
      // The service is asked at its own address and nowhere else: an
      // answer that sends the request on is not followed.
      redirect: 'error',
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body === undefined
          ? {}
          : { 'Content-Type': 'application/json' }),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.timeout(options.waitMs),
    });
    text = await response.text();
  } catch (error) {
    // The deadline's error is told by its name alone. It is made by the
    // runtime, not by this code, so it is not asked what it is an instance
    // of: that answer depends on where it was made.
    const name = (error as { name?: unknown } | null)?.name;
    throw new ProviderUnavailableError(
      provider,
      name === 'TimeoutError' ? 'TIMEOUT' : 'OUTAGE',
    );
  }
  if (response.status === 503) {
    throw new ProviderUnavailableError(provider, 'OUTAGE');
  }
  let body: unknown;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    throw new Error(`${provider} answered with something that is not JSON.`);
  }
  return { status: response.status, body };
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whole centavos, zero or more, that a number holds exactly. */
export const isCentavos = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

/** A reference from outside: 1 to 100 printable ASCII characters. */
export const isReference = (value: unknown): value is string =>
  typeof value === 'string' && /^[\x20-\x7E]{1,100}$/.test(value);

/** A service's address without a slash at its end, so that a path joins it cleanly. */
export const baseOf = (address: string | undefined): string =>
  (address ?? '').replace(/\/+$/, '');
