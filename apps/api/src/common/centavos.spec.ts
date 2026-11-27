import {
  assertCentavos,
  centavosFromColumn,
  centavosToColumn,
  formatCentavos,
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

describe('formatCentavos', () => {
  it.each([
    [0, '₱0.00'],
    [5, '₱0.05'],
    [99, '₱0.99'],
    [100, '₱1.00'],
    [1_999_999, '₱19,999.99'],
    [2_000_000, '₱20,000.00'],
    [15_000_000, '₱150,000.00'],
    [50_000_001, '₱500,000.01'],
    [100_000_000, '₱1,000,000.00'],
    [123_456_789_012, '₱1,234,567,890.12'],
    [-250, '-₱2.50'],
  ])('formats %d centavos as %s', (centavos, text) => {
    expect(formatCentavos(centavos)).toBe(text);
  });

  it('refuses a fraction of a centavo instead of rounding it', () => {
    expect(() => formatCentavos(100.5)).toThrow(RangeError);
  });
});
