// @ts-check

/** How a service answers its next call. */
export const CALL_BEHAVIOURS = /** @type {const} */ (["OK", "OUTAGE", "TIMEOUT"]);

const PRINTABLE_ASCII = /^[\x20-\x7E]{1,100}$/;

/**
 * A key or a reference: 1 to 100 printable ASCII characters.
 * @param {unknown} value
 * @returns {value is string}
 */
export const isKey = (value) =>
  typeof value === "string" && PRINTABLE_ASCII.test(value);

/**
 * Text a person wrote: a string of 1 to 200 characters.
 * @param {unknown} value
 * @returns {value is string}
 */
export const isText = (value) =>
  typeof value === "string" && value.length >= 1 && value.length <= 200;

/**
 * An amount of money: a whole number of centavos above zero that a number
 * holds exactly. Money is never a fraction here (ADR-001 R1).
 * @param {unknown} value
 * @returns {value is number}
 */
export const isCentavos = (value) =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;

/**
 * A reference of a prefix and six digits, for example ENV-000012.
 * @param {string} prefix
 * @param {number} number
 */
export const reference = (prefix, number) =>
  `${prefix}-${String(number).padStart(6, "0")}`;
