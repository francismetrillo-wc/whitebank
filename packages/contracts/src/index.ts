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
