import type { ValueTransformer } from 'typeorm';

/**
 * Money is a whole number of centavos everywhere (ADR-001 R1). This is the
 * one check that a value really is one: an integer that JavaScript can hold
 * exactly. Anything else is a bug upstream and is refused, not rounded.
 */
export function assertCentavos(value: number): number {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(
      `Money must be a whole number of centavos, received ${value}`,
    );
  }
  return value;
}

/**
 * Reads a `bigint` money column. PostgreSQL returns bigint as text, because
 * it can exceed what a JavaScript number holds exactly; this converts it
 * back and refuses a value that would lose precision.
 */
export function centavosFromColumn(value: string | null): number | null {
  return value === null ? null : assertCentavos(Number(value));
}

/** Checks a value on its way into a `bigint` money column. */
export function centavosToColumn(
  value: number | null | undefined,
): number | null | undefined {
  return value === null || value === undefined ? value : assertCentavos(value);
}

/** Attach to every `bigint` money column. */
export const centavosTransformer: ValueTransformer = {
  to: centavosToColumn,
  from: centavosFromColumn,
};
