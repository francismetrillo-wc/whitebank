import type { RatedGrade } from '../applications/application.types';

/** Integer centavos, whole months and basis points (ADR-001 R1, R2). */
export interface DemoProduct {
  code: string;
  name: string;
  minAmountCentavos: number;
  maxAmountCentavos: number;
  minTenorMonths: number;
  maxTenorMonths: number;
  /** The largest amount that may be approved without a person. */
  autoApprovalLimitCentavos: number;
  /** Add-on interest a month for each grade, in basis points: 120 is 1.20%. */
  monthlyRateBpByGrade: Record<RatedGrade, number>;
}

/**
 * The one seeded product. Its figures are the prototype's personal loan:
 * ₱20,000.00 to ₱500,000.00 over 6 to 36 months, automatic approval up to
 * ₱300,000.00, and add-on rates of 1.20%, 1.40% and 1.60% a month for
 * grades A, B and C.
 */
export const DEMO_PRODUCT: DemoProduct = {
  code: 'PL',
  name: 'Personal Loan',
  minAmountCentavos: 2_000_000,
  maxAmountCentavos: 50_000_000,
  minTenorMonths: 6,
  maxTenorMonths: 36,
  autoApprovalLimitCentavos: 30_000_000,
  monthlyRateBpByGrade: { A: 120, B: 140, C: 160 },
};
