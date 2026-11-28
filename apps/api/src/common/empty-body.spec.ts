import { assertEmptyBody } from './empty-body';
import { RequestValidationException } from './problem-details';

/**
 * A request that carries nothing: approving, escalating, and the three
 * booking acts. Whatever it carries is refused (ADR-002 R5).
 */
describe('assertEmptyBody', () => {
  it.each<[string, unknown]>([
    ['nothing', undefined],
    ['null', null],
    ['an empty object', {}],
  ])('accepts %s', (_label, body) => {
    expect(() => assertEmptyBody(body)).not.toThrow();
  });

  it.each<[string, unknown, string[]]>([
    ['one field', { amountCentavos: 20_000_000 }, ['amountCentavos']],
    ['two fields', { note: 'x', reasonCode: 'y' }, ['note', 'reasonCode']],
    ['a field that is empty', { note: undefined }, ['note']],
    ['a list', [], ['body']],
    ['a list of things', [{ amountCentavos: 1 }], ['body']],
    ['a sentence', 'book it', ['body']],
    ['a number', 0, ['body']],
    ['false', false, ['body']],
  ])('refuses %s, naming what should not be there', (_label, body, fields) => {
    let refusal: unknown;
    try {
      assertEmptyBody(body);
    } catch (error) {
      refusal = error;
    }

    expect(refusal).toBeInstanceOf(RequestValidationException);
    expect(
      (refusal as RequestValidationException).fieldErrors.map(
        (each) => each.field,
      ),
    ).toEqual(fields);
  });
});
