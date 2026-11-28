import { Injectable } from '@nestjs/common';
import {
  type BureauReport,
  type CreditBureauPort,
  ProviderUnavailableError,
  RELEASE_PROVIDER_MODE,
  type SubjectIdentity,
} from '@whitebank/contracts';
import { SIMULATED_BUREAU_FILES, UNKNOWN_BUREAU_FILE } from './simulated-files';
import { SimulatorSwitches } from './simulator-switches.service';

export const SIMULATED_CREDIT_BUREAU = 'simulated-credit-bureau';

/**
 * A credit bureau that is not one. It answers from a table in this
 * repository and calls nothing outside it. Everything it returns says so.
 */
@Injectable()
export class SimulatedCreditBureau implements CreditBureauPort {
  constructor(private readonly switches: SimulatorSwitches) {}

  async getReport(subject: SubjectIdentity): Promise<BureauReport> {
    const behaviour = await this.switches.takeNext('CREDIT_BUREAU');
    if (behaviour === 'OUTAGE') {
      throw new ProviderUnavailableError(SIMULATED_CREDIT_BUREAU, 'OUTAGE');
    }
    if (behaviour === 'TIMEOUT') {
      // A timeout is the service never answering. The caller decides how
      // long to wait, and gives up by itself.
      return new Promise<BureauReport>(() => {});
    }
    return {
      provider: {
        provider: SIMULATED_CREDIT_BUREAU,
        mode: RELEASE_PROVIDER_MODE,
      },
      ...(SIMULATED_BUREAU_FILES[subject.reference] ?? UNKNOWN_BUREAU_FILE),
    };
  }
}
