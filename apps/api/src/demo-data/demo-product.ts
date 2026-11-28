/** Integer centavos and whole months (ADR-001 R1). */
export interface DemoProduct {
  code: string;
  name: string;
  minAmountCentavos: number;
  maxAmountCentavos: number;
  minTenorMonths: number;
  maxTenorMonths: number;
}

/**
 * The one seeded product. Its ranges are the prototype's personal loan:
 * ₱20,000.00 to ₱500,000.00 over 6 to 36 months.
 */
export const DEMO_PRODUCT: DemoProduct = {
  code: 'PL',
  name: 'Personal Loan',
  minAmountCentavos: 2_000_000,
  maxAmountCentavos: 50_000_000,
  minTenorMonths: 6,
  maxTenorMonths: 36,
};
