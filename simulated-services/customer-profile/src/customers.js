// @ts-check

/**
 * The customers as the service first holds them. All synthetic: no real
 * person, account or figure.
 *
 * Each is the customer lending knows as the seeded applicant with the same
 * core customer reference, and the income and obligations here equal the
 * ones lending has on file for that applicant (a test compares them with
 * apps/api/src/demo-data/demo-applicants.ts). Lending's income check is the
 * comparison of what an applicant declares with what is held here.
 *
 * Money is whole centavos (ADR-001 R1).
 */
export const FIRST_CUSTOMERS = [
  {
    customerReference: "CUS-0001",
    fullName: "Maria Santos",
    monthlyIncomeCentavos: 7_800_000,
    monthlyObligationsCentavos: 1_200_000,
    account: { accountReference: "SAV-10004821", balanceCentavos: 4_235_075 },
  },
  {
    customerReference: "CUS-0002",
    fullName: "Joel Reyes",
    monthlyIncomeCentavos: 5_600_000,
    monthlyObligationsCentavos: 600_000,
    account: { accountReference: "SAV-10007356", balanceCentavos: 812_040 },
  },
  {
    customerReference: "CUS-0003",
    fullName: "Ramon Cruz",
    monthlyIncomeCentavos: 6_000_000,
    monthlyObligationsCentavos: 0,
    account: { accountReference: "SAV-10001190", balanceCentavos: 2_500_000 },
  },
  {
    customerReference: "CUS-0004",
    fullName: "Nico Villareal",
    monthlyIncomeCentavos: 7_000_000,
    monthlyObligationsCentavos: 3_010_000,
    account: { accountReference: "SAV-10006602", balanceCentavos: 1_560_025 },
  },
  {
    customerReference: "CUS-0005",
    fullName: "Rafael Gomez",
    monthlyIncomeCentavos: 18_000_000,
    monthlyObligationsCentavos: 3_500_000,
    account: { accountReference: "SAV-10009047", balanceCentavos: 31_248_050 },
  },
];

/** The months of income the service holds for each customer. */
export const INCOME_MONTHS = ["2026-09", "2026-10", "2026-11"];

/**
 * Each customer's income for those months, in centavos, oldest first. It
 * is not a transaction of the account and moves no balance.
 * @type {Record<string, number[]>}
 */
export const FIRST_INCOME = {
  "CUS-0001": [7_800_000, 7_800_000, 7_800_000],
  "CUS-0002": [5_460_000, 5_480_000, 5_500_000],
  "CUS-0003": [6_000_000, 6_000_000, 6_000_000],
  "CUS-0004": [7_000_000, 7_000_000, 7_000_000],
  "CUS-0005": [18_000_000, 18_000_000, 18_000_000],
};

/**
 * @param {string} customerReference
 * @returns {{ month: string, incomeCentavos: number }[]}
 */
export function firstIncome(customerReference) {
  return (FIRST_INCOME[customerReference] ?? []).map((incomeCentavos, index) => ({
    month: INCOME_MONTHS[index],
    incomeCentavos,
  }));
}

/**
 * The state the service starts from when it has none on disk.
 * @returns {State}
 */
export function firstState() {
  return {
    customers: FIRST_CUSTOMERS.map((customer) => ({
      ...customer,
      incomeMonths: firstIncome(customer.customerReference),
      account: { ...customer.account, kind: "SAVINGS", transactions: [] },
    })),
    credits: [],
    nextTransaction: 1,
  };
}

/**
 * @typedef {{
 *   reference: string,
 *   description: string,
 *   amountCentavos: number,
 *   balanceAfterCentavos: number,
 *   at: string,
 * }} Transaction
 * @typedef {{
 *   accountReference: string,
 *   kind: string,
 *   balanceCentavos: number,
 *   transactions: Transaction[],
 * }} Account
 * @typedef {{
 *   customerReference: string,
 *   fullName: string,
 *   monthlyIncomeCentavos: number,
 *   monthlyObligationsCentavos: number,
 *   incomeMonths?: { month: string, incomeCentavos: number }[],
 *   account: Account | null,
 * }} Customer
 * @typedef {{
 *   customers: Customer[],
 *   credits: { key: string, accountReference: string, transaction: Transaction }[],
 *   nextTransaction: number,
 * }} State
 */
