import { RequestValidationException } from './problem-details';

/**
 * For a request that carries nothing: approving, escalating. Whatever it
 * carries is refused as a field that should not be there, the same 400 an
 * unknown field gets anywhere else (ADR-002 R5). An approval, for one,
 * cannot bring its own terms.
 */
export function assertEmptyBody(body: unknown): void {
  if (body === undefined || body === null) return;
  const fields =
    typeof body === 'object' && !Array.isArray(body)
      ? Object.keys(body)
      : ['body'];
  if (fields.length === 0) return;
  throw new RequestValidationException(
    fields.map((field) => ({
      field,
      messages: [`property ${field} should not exist`],
    })),
  );
}
