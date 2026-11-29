/**
 * @whitebank/contracts
 *
 * The boundary between the lending workflow and the outside world.
 *
 * Every external service the workflow depends on (credit bureau, KYC and AML
 * screening, core banking, disbursement and, in edition 2.0, a fraud check,
 * a customer profile service and an e-signature service) is reached through
 * a port interface declared in this package. The lending modules import only these interfaces.
 * The adapters that implement them live in apps/api, and in this release every
 * adapter is a simulator: no real provider is ever called.
 *
 * Swapping a simulator for a real provider later means writing a new adapter
 * for the same port. Workflow and decision code do not change.
 *
 * A port is added with the slice that first needs it.
 */

/**
 * How an adapter talks to its provider. Only "simulated" exists in this
 * release; the other two are named so that records can say which mode
 * produced them (PRD requirement LND-IH-008).
 */
export type ProviderMode = "simulated" | "sandbox" | "live";

/** Carried on everything a provider returns, so results can be labelled. */
export interface ProviderInfo {
  /** Stable name of the adapter, for example "simulated-credit-bureau". */
  readonly provider: string;
  readonly mode: ProviderMode;
}

/** The mode of every adapter shipped in this release. */
export const RELEASE_PROVIDER_MODE: ProviderMode = "simulated";

/** Who a provider is being asked about. */
export interface SubjectIdentity {
  /** The bank's own reference for the person, for example APL-0001. */
  readonly reference: string;
  readonly fullName: string;
  /** ISO date, for example 1995-03-14. */
  readonly dateOfBirth: string;
}

/**
 * Why a provider gave no answer. An adapter reports an outage by throwing
 * ProviderUnavailableError. A timeout is decided by the caller, which waits
 * only so long. Anything else an adapter throws is its own fault and is
 * recorded as an error.
 */
export type UnavailableReason = "OUTAGE" | "TIMEOUT" | "ERROR";

/** Thrown by an adapter whose provider cannot be reached. */
export class ProviderUnavailableError extends Error {
  constructor(
    readonly provider: string,
    readonly reason: UnavailableReason = "OUTAGE",
  ) {
    super(`${provider} is unavailable (${reason})`);
    this.name = "ProviderUnavailableError";
  }
}

// ---------------------------------------------------------- credit bureau

/** A full file has enough history to carry a bureau score. A thin one has not. */
export type BureauFileDepth = "FULL" | "THIN";

export interface BureauReport {
  readonly provider: ProviderInfo;
  readonly fileDepth: BureauFileDepth;
  /** The bureau's own score. Null for a thin file. */
  readonly bureauScore: number | null;
  readonly tradeLines: number;
  readonly missedPaymentLast12Months: boolean;
  readonly existingDefault: boolean;
}

export interface CreditBureauPort {
  getReport(subject: SubjectIdentity): Promise<BureauReport>;
}

/** What the lending code asks its container for. An adapter is bound to it elsewhere. */
export const CREDIT_BUREAU_PORT = "CreditBureauPort";

// ------------------------------------------------- screening (KYC and AML)

export interface ScreeningResult {
  readonly provider: ProviderInfo;
  readonly identityVerified: boolean;
  /** A match on a sanctions list or watchlist. */
  readonly sanctionsMatch: boolean;
}

export interface ScreeningPort {
  screen(subject: SubjectIdentity): Promise<ScreeningResult>;
}

export const SCREENING_PORT = "ScreeningPort";

// ------------------------------------------------------------ core banking

/**
 * A request to open a loan account. Money is whole centavos and the rate
 * whole basis points a month (ADR-001 R1, R2).
 */
export interface OpenLoanAccountRequest {
  /**
   * One key for a booking's whole life, the same on every attempt
   * (ADR-004 R1, R2). A provider that has already opened an account under
   * this key returns that account and opens no other.
   */
  readonly idempotencyKey: string;
  /** Lending's own reference for the application, for example APP-000123. */
  readonly applicationReference: string;
  readonly borrower: SubjectIdentity;
  readonly principalCentavos: number;
  readonly tenorMonths: number;
  /** Add-on interest a month, in basis points. */
  readonly monthlyRateBp: number;
  /**
   * The calendar date the account is opened on, as an ISO date. Used only
   * by the call that opens the account: a repeated key returns the account
   * with the dates it was first opened with (ADR-004 R9).
   */
  readonly openingDate: string;
}

/** One instalment of a repayment schedule, as the core calculated it. */
export interface RepaymentInstalment {
  /** 1 for the first instalment. */
  readonly number: number;
  /** ISO date. */
  readonly dueDate: string;
  readonly principalCentavos: number;
  readonly interestCentavos: number;
  /** The two parts together. */
  readonly amountCentavos: number;
}

/**
 * A loan account as the core holds it. The core calculates the interest
 * and the schedule; lending stores what is returned here and calculates
 * neither (ADR-001 R5).
 */
export interface LoanAccount {
  readonly provider: ProviderInfo;
  /**
   * The core's own reference for the account, for example LN-000123: 1 to
   * 100 printable ASCII characters.
   */
  readonly accountReference: string;
  readonly principalCentavos: number;
  readonly tenorMonths: number;
  readonly monthlyRateBp: number;
  readonly interestCentavos: number;
  /** The principal plus the interest. */
  readonly totalRepayableCentavos: number;
  /** ISO date. */
  readonly openedOn: string;
  readonly schedule: readonly RepaymentInstalment[];
}

/** The terms a loan is quoted for. No key and no date: a quote opens nothing (ADR-005 R10). */
export interface LoanQuoteRequest {
  readonly principalCentavos: number;
  readonly tenorMonths: number;
  /** Add-on interest a month, in basis points. */
  readonly monthlyRateBp: number;
}

/**
 * What a loan on given terms would cost, as the core calculates it and by
 * the arithmetic it opens accounts with. Amounts only: an instalment's date
 * depends on the day the account is opened. Lending stores what is returned
 * here and calculates none of it (ADR-001 R5).
 */
export interface LoanQuote {
  readonly provider: ProviderInfo;
  readonly principalCentavos: number;
  readonly tenorMonths: number;
  readonly monthlyRateBp: number;
  readonly interestCentavos: number;
  /** The principal plus the interest. */
  readonly totalRepayableCentavos: number;
  /** As many as months. */
  readonly instalments: number;
  /** Every instalment but the last. */
  readonly regularInstalmentCentavos: number;
  /** The last instalment, which takes what remains. */
  readonly lastInstalmentCentavos: number;
}

export interface CoreBankingPort {
  openLoanAccount(request: OpenLoanAccountRequest): Promise<LoanAccount>;
}

export const CORE_BANKING_PORT = "CoreBankingPort";

/**
 * The core's quote, as a port of its own, so that nothing written against
 * CoreBankingPort changes. One adapter stands behind both. Edition 2.0
 * asks it when it prepares an offer.
 */
export interface LoanQuotePort {
  quoteLoan(request: LoanQuoteRequest): Promise<LoanQuote>;
}

export const LOAN_QUOTE_PORT = "LoanQuotePort";

// ------------------------------------------------------------ disbursement

/** A request to release a loan's funds to its borrower. */
export interface ReleaseFundsRequest {
  /** The booking's key (ADR-004 R2). A repeated key releases nothing more. */
  readonly idempotencyKey: string;
  /** The loan account the funds belong to, as the core named it. */
  readonly accountReference: string;
  readonly amountCentavos: number;
  /**
   * The borrower's deposit account the funds go to. Edition 2.0 names it;
   * edition 1.0 names none, and the provider then credits nothing.
   */
  readonly receivingAccountReference?: string;
}

/** What a disbursement provider did, and when. */
export interface DisbursementReceipt {
  readonly provider: ProviderInfo;
  /**
   * The provider's own reference for the release, for example DSB-000123:
   * 1 to 100 printable ASCII characters.
   */
  readonly disbursementReference: string;
  readonly accountReference: string;
  readonly amountCentavos: number;
  /**
   * When the provider released the funds: ISO 8601 in UTC, ending in Z or
   * +00:00, with a fraction of at most nine digits, for example
   * 2026-12-01T02:00:00.000Z. Lending keeps it to the millisecond.
   */
  readonly releasedAt: string;
  /** The deposit account the funds went to, when the request named one. */
  readonly receivingAccountReference?: string | null;
}

export interface DisbursementPort {
  release(request: ReleaseFundsRequest): Promise<DisbursementReceipt>;
}

export const DISBURSEMENT_PORT = "DisbursementPort";

// ------------------------------------------------- fraud check (edition 2.0)

export interface FraudCheckResult {
  readonly provider: ProviderInfo;
  /** True when the provider raises a flag on the person. */
  readonly flagged: boolean;
}

export interface FraudCheckPort {
  check(subject: SubjectIdentity): Promise<FraudCheckResult>;
}

export const FRAUD_CHECK_PORT = "FraudCheckPort";

// -------------------------------------------- customer profile (edition 2.0)

/** What the bank's own systems hold about a customer, outside lending. */
export interface CustomerProfile {
  readonly provider: ProviderInfo;
  /** The core's reference for the customer, for example CUS-0001. */
  readonly customerReference: string;
  /** Integer centavos. */
  readonly monthlyIncomeCentavos: number;
  /** Integer centavos. */
  readonly monthlyObligationsCentavos: number;
  /** The deposit account a loan's funds would go to. Null when there is none. */
  readonly account: { readonly accountReference: string } | null;
}

/**
 * The service's analysis of a customer's bank statements: the income that
 * reached the customer's account in each of the latest months it holds.
 * Every figure is the service's. Lending stores them as given and
 * calculates none (ADR-001 R5); whether they bear out what an applicant
 * declared is lending's to decide.
 */
export interface StatementAnalysis {
  readonly provider: ProviderInfo;
  readonly customerReference: string;
  /** The deposit account the statements are of. */
  readonly accountReference: string;
  /** How many months were asked for. */
  readonly monthsAsked: number;
  /** How many of them the service holds: at most the months asked. */
  readonly monthsCovered: number;
  /** Integer centavos, over the months covered. Zero when none is. */
  readonly averageMonthlyIncomeCentavos: number;
}

export interface CustomerProfilePort {
  getProfile(customerReference: string): Promise<CustomerProfile>;
  /** The analysis of the customer's latest `months` months of statements. */
  analyseStatements(
    customerReference: string,
    months: number,
  ): Promise<StatementAnalysis>;
}

export const CUSTOMER_PROFILE_PORT = "CustomerProfilePort";

// ------------------------------------------------- e-signature (edition 2.0)

/** A request to prepare an agreement for one signer. */
export interface PrepareEnvelopeRequest {
  /**
   * One key for an application's agreement, the same on every attempt. A
   * provider that has already prepared an envelope under it returns that
   * envelope and prepares no other.
   */
  readonly idempotencyKey: string;
  /** Lending's own reference for the application, for example APP-000123. */
  readonly applicationReference: string;
  /** The core's reference for the customer who is to sign. */
  readonly signerReference: string;
  readonly signerName: string;
}

/** An agreement at the e-signature provider, and whether it is signed. */
export interface Envelope {
  readonly provider: ProviderInfo;
  /** The provider's own reference, for example ENV-000123. */
  readonly envelopeReference: string;
  /** Who it was prepared for. */
  readonly signerReference: string;
  readonly signed: boolean;
  /** Who signed. Null until signed. */
  readonly signedByReference: string | null;
  /** ISO 8601 in UTC. Null until signed. */
  readonly signedAt: string | null;
  /** The provider's reference for the signature, for example SIG-000123. Null until signed. */
  readonly signatureReference: string | null;
}

export interface ESignaturePort {
  prepare(request: PrepareEnvelopeRequest): Promise<Envelope>;
  getEnvelope(envelopeReference: string): Promise<Envelope>;
}

export const ESIGNATURE_PORT = "ESignaturePort";
