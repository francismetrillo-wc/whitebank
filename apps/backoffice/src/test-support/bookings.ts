import type {
  Booking,
  BookingActions,
  BookingFailure,
  BookingItem,
  Disbursement,
  Instalment,
  LoanAccount,
} from "@/lib/bookings";

/**
 * Bookings and loans as the API returns them, for the console's unit tests.
 * The figures are the ones the API's own tests assert; nothing here is
 * computed, except that equal instalments are written once and repeated.
 */

const marco = { id: "marco-id", fullName: "Marco Bautista" };
const ella = { id: "ella-id", fullName: "Ella Reyes" };

const KEY = "0f8c2d4e-6a1b-4c3d-9e5f-7a8b9c0d1e2f";

/** Maria Santos's booking, submitted by Marco Bautista and awaiting its check. */
export const mariaPending: Booking = {
  amountCentavos: 15_000_000,
  tenorMonths: 24,
  monthlyRateBp: 120,
  idempotencyKey: KEY,
  madeBy: marco,
  madeAt: "2026-12-01T02:00:00.000Z",
  checkedBy: null,
  checkedAt: null,
  attempts: 0,
  lastFailure: null,
};

/** Core banking did not answer the check. */
export const coreDidNotAnswer: BookingFailure = {
  service: "CORE_BANKING",
  kind: "NO_ANSWER",
  mode: "simulated",
  at: "2026-12-01T03:00:00.000Z",
};
export const coreDidNotAgree: BookingFailure = {
  ...coreDidNotAnswer,
  kind: "DISAGREED",
};
export const disbursementDidNotAnswer: BookingFailure = {
  ...coreDidNotAnswer,
  service: "DISBURSEMENT",
};
export const disbursementDidNotAgree: BookingFailure = {
  ...coreDidNotAnswer,
  service: "DISBURSEMENT",
  kind: "DISAGREED",
};

/** The same booking, checked by Ella Reyes while core banking did not answer. */
export const mariaFailed: Booking = {
  ...mariaPending,
  checkedBy: ella,
  checkedAt: "2026-12-01T03:00:00.000Z",
  attempts: 1,
  lastFailure: coreDidNotAnswer,
};

/** Checked by Ella Reyes, and booked at once. */
export const mariaChecked: Booking = {
  ...mariaPending,
  checkedBy: ella,
  checkedAt: "2026-12-01T03:00:00.000Z",
  attempts: 1,
};

/** Booked by a retry after the failure above. */
export const mariaBookedOnRetry: Booking = { ...mariaFailed, attempts: 2 };

/** Instalments due on the first of each month from January 2027. */
const monthly = (
  count: number,
  each: Omit<Instalment, "number" | "dueDate">,
): Instalment[] =>
  Array.from({ length: count }, (_, index) => {
    const year = 2027 + Math.floor(index / 12);
    const month = String((index % 12) + 1).padStart(2, "0");
    return { number: index + 1, dueDate: `${year}-${month}-01`, ...each };
  });

/** ₱150,000.00 over 24 months at 1.20% a month: 24 equal instalments. */
export const mariaLoan: LoanAccount = {
  accountReference: "LN-000001",
  provider: { provider: "simulated-core-banking", mode: "simulated" },
  principalCentavos: 15_000_000,
  tenorMonths: 24,
  monthlyRateBp: 120,
  interestCentavos: 4_320_000,
  totalRepayableCentavos: 19_320_000,
  openedOn: "2026-12-01",
  bookedAt: "2026-12-01T03:00:00.000Z",
  schedule: monthly(24, {
    principalCentavos: 625_000,
    interestCentavos: 180_000,
    amountCentavos: 805_000,
  }),
};

/** ₱120,000.00 over 36 months at 1.60% a month: the last instalment differs. */
export const joelLoan: LoanAccount = {
  accountReference: "LN-000002",
  provider: { provider: "simulated-core-banking", mode: "simulated" },
  principalCentavos: 12_000_000,
  tenorMonths: 36,
  monthlyRateBp: 160,
  interestCentavos: 6_912_000,
  totalRepayableCentavos: 18_912_000,
  openedOn: "2026-12-01",
  bookedAt: "2026-12-01T03:00:00.000Z",
  schedule: [
    ...monthly(35, {
      principalCentavos: 333_333,
      interestCentavos: 192_000,
      amountCentavos: 525_333,
    }),
    {
      number: 36,
      dueDate: "2029-12-01",
      principalCentavos: 333_345,
      interestCentavos: 192_000,
      amountCentavos: 525_345,
    },
  ],
};

export const mariaDisbursement: Disbursement = {
  disbursementReference: "DSB-000001",
  provider: { provider: "simulated-disbursement", mode: "simulated" },
  amountCentavos: 15_000_000,
  releasedAt: "2026-12-01T03:00:00.000Z",
};

export const NO_BOOKING_ACTIONS: BookingActions = { actions: [], blocked: null };
export const maySubmit: BookingActions = { actions: ["SUBMIT"], blocked: null };
export const mayCheck: BookingActions = { actions: ["CHECK"], blocked: null };
export const mayRetry: BookingActions = { actions: ["RETRY"], blocked: null };
/** A supervisor who submitted the booking herself. */
export const ownBooking: BookingActions = {
  actions: [],
  blocked: "OWN_BOOKING",
};

/** Maria Santos's automatically approved application, in the bookings list. */
export const mariaApprovedItem: BookingItem = {
  id: "a7a3e776-f516-411b-afbb-c3db348cadc2",
  reference: "APP-000001",
  status: "AUTO_APPROVED",
  applicant: { fullName: "Maria Santos" },
  product: { name: "Personal Loan" },
  approvedTerms: {
    amountCentavos: 15_000_000,
    tenorMonths: 24,
    monthlyRateBp: 120,
    grade: "A",
  },
  booking: null,
  updatedAt: "2026-12-01T02:00:00.000Z",
};
