export interface DemoApplicant {
  /** Stable key. The seeding upserts on it. */
  reference: string;
  /**
   * The core's own reference for the customer: what the systems outside
   * lending know the person by (ADR-005).
   */
  coreCustomerReference: string;
  fullName: string;
  /** ISO date. */
  dateOfBirth: string;
  employerName: string;
  /** ISO date. */
  employedSince: string;
  /** Integer centavos. */
  monthlyIncomeCentavos: number;
  /** Integer centavos. */
  monthlyObligationsCentavos: number;
}

/**
 * The seeded applicants. All synthetic: no real person, employer or figure.
 *
 * Each one exists to show a path through the lending rules that arrive in
 * the next slices. The names, ages, employers, incomes and obligations
 * follow the prototype, with one correction noted below.
 *
 *   Maria Santos    low debt, long history: the automatic approval
 *   Joel Reyes      new to credit: the referral, and the counter-offer
 *   Ramon Cruz      no obligations at all: the screening decline
 *   Nico Villareal  debt at 43% of income: the debt-to-income referral
 *   Rafael Gomez    the largest loan the product allows: above the
 *                   automatic limit and above one approver's authority
 *
 * Nico Villareal: the prototype describes a debt to income of 43% but gives
 * him obligations of ₱18,500 on ₱70,000, which is 26%. His obligations here
 * are ₱30,100, which is 43% exactly.
 */
export const DEMO_APPLICANTS: readonly DemoApplicant[] = [
  {
    reference: 'APL-0001',
    coreCustomerReference: 'CUS-0001',
    fullName: 'Maria Santos',
    dateOfBirth: '1995-03-14',
    employerName: 'Lumen Health Systems',
    employedSince: '2019-06-01',
    monthlyIncomeCentavos: 7_800_000,
    monthlyObligationsCentavos: 1_200_000,
  },
  {
    reference: 'APL-0002',
    coreCustomerReference: 'CUS-0002',
    fullName: 'Joel Reyes',
    dateOfBirth: '1999-08-22',
    employerName: 'Brightline BPO Services',
    employedSince: '2023-09-01',
    monthlyIncomeCentavos: 5_600_000,
    monthlyObligationsCentavos: 600_000,
  },
  {
    reference: 'APL-0003',
    coreCustomerReference: 'CUS-0003',
    fullName: 'Ramon Cruz',
    dateOfBirth: '1974-05-09',
    employerName: 'Undisclosed trading company',
    employedSince: '2021-02-01',
    monthlyIncomeCentavos: 6_000_000,
    monthlyObligationsCentavos: 0,
  },
  {
    reference: 'APL-0004',
    coreCustomerReference: 'CUS-0004',
    fullName: 'Nico Villareal',
    dateOfBirth: '1991-01-30',
    employerName: 'Sierra Telecom',
    employedSince: '2018-04-01',
    monthlyIncomeCentavos: 7_000_000,
    monthlyObligationsCentavos: 3_010_000,
  },
  {
    reference: 'APL-0005',
    coreCustomerReference: 'CUS-0005',
    fullName: 'Rafael Gomez',
    dateOfBirth: '1982-07-17',
    employerName: 'Gomez Hardware (owner)',
    employedSince: '2012-03-01',
    monthlyIncomeCentavos: 18_000_000,
    monthlyObligationsCentavos: 3_500_000,
  },
];
