/**
 * A rate is a whole number of basis points a month (ADR-001 R2). This is
 * the one place it becomes text for a person: 160 becomes "1.60%". Integer
 * arithmetic only.
 */
export function formatRateBp(basisPoints: number): string {
  if (!Number.isSafeInteger(basisPoints) || basisPoints < 0) {
    throw new RangeError(
      `A rate must be a whole number of basis points, received ${basisPoints}`,
    );
  }
  const hundredths = basisPoints % 100;
  const whole = (basisPoints - hundredths) / 100;
  return `${whole}.${String(hundredths).padStart(2, '0')}%`;
}
