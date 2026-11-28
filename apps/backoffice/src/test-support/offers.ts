import type { Offer } from "@/lib/offers";

/**
 * Offers as the API returns them, for the console's tests: Maria Santos's
 * awaiting her and signed, and Joel Reyes's counter-offer.
 */
const label = (provider: string) => ({ provider, mode: "simulated" });
export const mariaOffer: Offer = {
  state: "AWAITING_BORROWER",
  amountCentavos: 15_000_000,
  tenorMonths: 24,
  monthlyRateBp: 120,
  cost: {
    interestCentavos: 4_320_000,
    totalRepayableCentavos: 19_320_000,
    instalments: 24,
    regularInstalmentCentavos: 805_000,
    lastInstalmentCentavos: 805_000,
    provider: label("simulated-core-banking"),
  },
  receivingAccount: {
    accountReference: "SAV-10004821",
    provider: label("simulated-customer-profile"),
  },
  agreement: {
    envelopeReference: "ENV-000001",
    signerName: "Maria Santos",
    signatureReference: null,
    signedAt: null,
    provider: label("simulated-e-signature"),
  },
  preparedAt: "2026-12-01T02:00:00.000Z",
  acceptedAt: null,
};
export const mariaSigned: Offer = {
  ...mariaOffer,
  state: "ACCEPTED",
  acceptedAt: "2026-12-01T02:06:00.000Z",
  agreement: {
    ...mariaOffer.agreement,
    signatureReference: "SIG-000001",
    signedAt: "2026-12-01T02:05:00.000Z",
  },
};
export const joelOffer: Offer = {
  ...mariaOffer,
  amountCentavos: 12_000_000,
  tenorMonths: 36,
  monthlyRateBp: 160,
  cost: {
    interestCentavos: 6_912_000,
    totalRepayableCentavos: 18_912_000,
    instalments: 36,
    regularInstalmentCentavos: 525_333,
    lastInstalmentCentavos: 525_345,
    provider: label("simulated-core-banking"),
  },
  receivingAccount: {
    accountReference: "SAV-10007356",
    provider: label("simulated-customer-profile"),
  },
  agreement: { ...mariaOffer.agreement, signerName: "Joel Reyes" },
};
