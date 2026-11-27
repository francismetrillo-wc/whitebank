import type { FieldChange, RecordedValue } from './case-history.types';

/**
 * The values that differ between two versions of a record, in the order the
 * fields are given. A field that is the same in both is left out, so an
 * edit that changes nothing produces an empty list.
 */
export function diffFields<Field extends string>(
  fields: readonly Field[],
  before: Record<Field, RecordedValue>,
  after: Record<Field, RecordedValue>,
): FieldChange[] {
  return fields
    .filter((field) => before[field] !== after[field])
    .map((field) => ({
      field,
      before: before[field],
      after: after[field],
    }));
}
