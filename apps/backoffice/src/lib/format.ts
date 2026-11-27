/**
 * Display formatting. The API sends money as integer centavos and times as
 * ISO 8601 strings in UTC; this is the only place they become text for staff.
 */

/**
 * Formats integer centavos as Philippine pesos, for example 15000000 becomes
 * "₱150,000.00". Uses integer arithmetic only: the amount is never divided
 * into a fraction, so no centavo can be lost to rounding.
 */
export function formatCentavos(centavos: number): string {
  if (!Number.isSafeInteger(centavos)) {
    throw new RangeError(
      `Money must be a whole number of centavos, received ${centavos}`,
    );
  }
  const sign = centavos < 0 ? "-" : "";
  const absolute = Math.abs(centavos);
  const cents = absolute % 100;
  const pesos = (absolute - cents) / 100;
  return `${sign}₱${pesos.toLocaleString("en-PH")}.${String(cents).padStart(2, "0")}`;
}

const DATE_TIME = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "Asia/Manila",
});

/** Formats an ISO timestamp in Philippine time, whatever the server's own time zone is. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Not a valid timestamp: ${iso}`);
  }
  return DATE_TIME.format(date);
}
