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
 * The port interfaces themselves are added with the slice that first needs
 * them. This file holds what all of them share.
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
