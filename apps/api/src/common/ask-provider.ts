import type { Logger } from '@nestjs/common';
import {
  ProviderUnavailableError,
  type UnavailableReason,
} from '@whitebank/contracts';

/**
 * How a question to an external service ended: with its answer, or with the
 * fact that it gave none. "Unavailable" is a value the caller has a rule
 * for, not an exception (ADR-003 R6, ADR-004 R7).
 */
export type ProviderAnswer<T> =
  | { status: 'ANSWERED'; answer: T }
  | { status: 'UNAVAILABLE'; reason: UnavailableReason };

/**
 * Asks a service, and waits only so long. Whatever goes wrong, the result
 * is a value: the answer, or "unavailable" with why. An outage is what an
 * adapter reports; a timeout is this function giving up; anything else an
 * adapter throws is its own fault, logged, and treated the same way, so a
 * faulty provider can never fail the request that asked it.
 *
 * Call it outside any database transaction: it may wait for the whole of
 * `waitMs`.
 */
export async function askProvider<T>(
  service: string,
  call: () => Promise<T>,
  options: { waitMs: number; logger: Logger },
): Promise<ProviderAnswer<T>> {
  let timer: NodeJS.Timeout | undefined;
  const gaveUp = new Promise<ProviderAnswer<T>>((resolve) => {
    timer = setTimeout(
      () => resolve({ status: 'UNAVAILABLE', reason: 'TIMEOUT' }),
      options.waitMs,
    );
  });
  const answer = Promise.resolve()
    .then(call)
    .then(
      (value): ProviderAnswer<T> => ({ status: 'ANSWERED', answer: value }),
      (error: unknown): ProviderAnswer<T> => {
        if (error instanceof ProviderUnavailableError) {
          return { status: 'UNAVAILABLE', reason: error.reason };
        }
        // Where it failed, not what it said: a provider's message could
        // carry details of the person it was asked about, and those are
        // never logged.
        options.logger.error(
          `The ${service} failed unexpectedly (${error instanceof Error ? error.name : typeof error}) and is treated as not answering`,
          stackFrames(error),
        );
        return { status: 'UNAVAILABLE', reason: 'ERROR' };
      },
    );
  try {
    return await Promise.race([answer, gaveUp]);
  } finally {
    clearTimeout(timer);
  }
}

/** The "at ..." lines of an error's stack, without its message. */
function stackFrames(error: unknown): string | undefined {
  if (!(error instanceof Error) || !error.stack) return undefined;
  return error.stack
    .split('\n')
    .filter((line) => line.trimStart().startsWith('at '))
    .join('\n');
}
