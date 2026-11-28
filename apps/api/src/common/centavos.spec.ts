import {
  assertCentavos,
  centavosFromColumn,
  centavosToColumn,
} from './centavos';

describe('centavos', () => {
  it('accepts a whole number of centavos', () => {
    expect(assertCentavos(100_000_000)).toBe(100_000_000);
    expect(assertCentavos(0)).toBe(0);
  });

  it('refuses a fraction of a centavo instead of rounding it', () => {
    expect(() => assertCentavos(100.5)).toThrow(RangeError);
  });

  it('refuses a number too large to be exact', () => {
    expect(() => assertCentavos(Number.MAX_SAFE_INTEGER + 1)).toThrow(
      RangeError,
    );
  });

  it('reads a bigint column, which arrives as text, back as a number', () => {
    expect(centavosFromColumn('25000000')).toBe(25_000_000);
    expect(centavosFromColumn(null)).toBeNull();
  });

  it('refuses a stored value that a number cannot hold exactly', () => {
    expect(() => centavosFromColumn('9007199254740993')).toThrow(RangeError);
  });

  it('passes null through when writing, and checks everything else', () => {
    expect(centavosToColumn(null)).toBeNull();
    expect(centavosToColumn(15_000_000)).toBe(15_000_000);
    expect(() => centavosToColumn(1.25)).toThrow(RangeError);
  });
});
