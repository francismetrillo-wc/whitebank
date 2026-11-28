/**
 * @whitebank/contracts
 *
 * The boundary between the lending workflow and the outside world.
 *
 * Every external service the workflow depends on (credit bureau, KYC and AML
 * screening, core banking, disbursement) is reached through a port interface
 * declared in this package. The lending modules import only these interfaces.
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
export type ProviderMode = 'simulated' | 'sandbox' | 'live';

/** Carried on everything a provider returns, so results can be labelled. */
export interface ProviderInfo {
  /** Stable name of the adapter, for example "simulated-credit-bureau". */
  readonly provider: string;
  readonly mode: ProviderMode;
}

/** The mode of every adapter shipped in this release. */
export const RELEASE_PROVIDER_MODE: ProviderMode = 'simulated';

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
export type UnavailableReason = 'OUTAGE' | 'TIMEOUT' | 'ERROR';

/** Thrown by an adapter whose provider cannot be reached. */
export class ProviderUnavailableError extends Error {
  constructor(
    readonly provider: string,
    readonly reason: UnavailableReason = 'OUTAGE',
  ) {
    super(`${provider} is unavailable (${reason})`);
    this.name = 'ProviderUnavailableError';
  }
}

// ---------------------------------------------------------- credit bureau

/** A full file has enough history to carry a bureau score. A thin one has not. */
export type BureauFileDepth = 'FULL' | 'THIN';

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
export const CREDIT_BUREAU_PORT = 'CreditBureauPort';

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

export const SCREENING_PORT = 'ScreeningPort';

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

export interface CoreBankingPort {
  openLoanAccount(request: OpenLoanAccountRequest): Promise<LoanAccount>;
}

export const CORE_BANKING_PORT = 'CoreBankingPort';

// ------------------------------------------------------------ disbursement

/** A request to release a loan's funds to its borrower. */
export interface ReleaseFundsRequest {
  /** The booking's key (ADR-004 R2). A repeated key releases nothing more. */
  readonly idempotencyKey: string;
  /** The loan account the funds belong to, as the core named it. */
  readonly accountReference: string;
  readonly amountCentavos: number;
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
}

export interface DisbursementPort {
  release(request: ReleaseFundsRequest): Promise<DisbursementReceipt>;
}

export const DISBURSEMENT_PORT = 'DisbursementPort';
