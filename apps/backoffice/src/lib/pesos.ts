/**
 * Peso amounts as staff type them, turned into integer centavos.
 *
 * No floating-point number is ever made from the text (ADR-001 R6). The
 * pesos and the centavos are read as two whole numbers and combined with
 * integer arithmetic, so "150000.10" is exactly 15,000,010 centavos.
 */

/** The largest number of peso digits whose centavos a number holds exactly. */
const MAX_PESO_DIGITS = 13;

/**
 * Digits, either plain or grouped in threes with commas, then optionally a
 * point and one or two digits. An optional peso sign in front.
 */
const PESO_AMOUNT = /^₱?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/;

/**
 * Reads a peso amount. Returns integer centavos, or null when the text is
 * not a peso amount: letters, a wrong grouping such as "1,50", more than two
 * decimals, a negative sign, or more digits than can be held exactly.
 */
export function parsePesos(text: string): number | null {
  const match = PESO_AMOUNT.exec(text.trim());
  if (!match) return null;

  const pesoDigits = match[1].replaceAll(",", "");
  if (pesoDigits.length > MAX_PESO_DIGITS) return null;

  const pesos = Number(pesoDigits);
  const centavos = Number((match[2] ?? "").padEnd(2, "0"));
  return pesos * 100 + centavos;
}

/**
 * Integer centavos as the text of a form field, for example 7800000 becomes
 * "78,000.00". The same integer arithmetic as the display formatter, with no
 * peso sign: the field's label carries it.
 */
export function pesosForInput(centavos: number): string {
  if (!Number.isSafeInteger(centavos) || centavos < 0) {
    throw new RangeError(
      `Money must be a whole, non-negative number of centavos, received ${centavos}`,
    );
  }
  const cents = centavos % 100;
  const pesos = String((centavos - cents) / 100).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ",",
  );
  return `${pesos}.${String(cents).padStart(2, "0")}`;
}
