import type { BureauFileDepth } from '@whitebank/contracts';

/**
 * What the simulated services know. All of it is invented for this build:
 * no real person, bureau or list. Each seeded applicant has a fixed file,
 * so the same question always gets the same answer.
 *
 * Keyed by the bank's reference for the applicant (APL-0001 ...).
 */

export interface SimulatedBureauFile {
  fileDepth: BureauFileDepth;
  bureauScore: number | null;
  tradeLines: number;
  missedPaymentLast12Months: boolean;
  existingDefault: boolean;
}

const cleanFullFile = (
  bureauScore: number,
  tradeLines: number,
): SimulatedBureauFile => ({
  fileDepth: 'FULL',
  bureauScore,
  tradeLines,
  missedPaymentLast12Months: false,
  existingDefault: false,
});

export const SIMULATED_BUREAU_FILES: Readonly<
  Record<string, SimulatedBureauFile>
> = {
  // Maria Santos: a long, clean history.
  'APL-0001': cleanFullFile(748, 6),
  // Joel Reyes: new to credit. One trade line is not enough for a score.
  'APL-0002': {
    fileDepth: 'THIN',
    bureauScore: null,
    tradeLines: 1,
    missedPaymentLast12Months: false,
    existingDefault: false,
  },
  // Ramon Cruz: an ordinary file. He is stopped by screening, not by this.
  'APL-0003': cleanFullFile(655, 4),
  // Nico Villareal.
  'APL-0004': cleanFullFile(671, 5),
  // Rafael Gomez.
  'APL-0005': cleanFullFile(698, 9),
};

/** Anyone the bureau has no file for: a thin file with nothing in it. */
export const UNKNOWN_BUREAU_FILE: SimulatedBureauFile = {
  fileDepth: 'THIN',
  bureauScore: null,
  tradeLines: 0,
  missedPaymentLast12Months: false,
  existingDefault: false,
};

export interface SimulatedScreening {
  identityVerified: boolean;
  sanctionsMatch: boolean;
}

/** Everyone is verified and clear, except where listed here. */
export const CLEARED: SimulatedScreening = {
  identityVerified: true,
  sanctionsMatch: false,
};

export const SIMULATED_SCREENING: Readonly<Record<string, SimulatedScreening>> =
  {
    // Ramon Cruz: a match on a (simulated) sanctions list.
    'APL-0003': { identityVerified: true, sanctionsMatch: true },
  };
