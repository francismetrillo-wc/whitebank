import { Injectable } from '@nestjs/common';
import {
  ProviderUnavailableError,
  RELEASE_PROVIDER_MODE,
  type ScreeningPort,
  type ScreeningResult,
  type SubjectIdentity,
} from '@whitebank/contracts';
import { CLEARED, SIMULATED_SCREENING } from './simulated-files';
import { SimulatorSwitches } from './simulator-switches.service';

export const SIMULATED_SCREENING_SERVICE = 'simulated-screening';

/**
 * Identity and sanctions screening that is not real. It answers from a
 * table in this repository and consults no list of any kind.
 */
@Injectable()
export class SimulatedScreening implements ScreeningPort {
  constructor(private readonly switches: SimulatorSwitches) {}

  async screen(subject: SubjectIdentity): Promise<ScreeningResult> {
    const behaviour = await this.switches.takeNext('SCREENING');
    if (behaviour === 'OUTAGE') {
      throw new ProviderUnavailableError(SIMULATED_SCREENING_SERVICE, 'OUTAGE');
    }
    if (behaviour === 'TIMEOUT') {
      return new Promise<ScreeningResult>(() => {});
    }
    return {
      provider: {
        provider: SIMULATED_SCREENING_SERVICE,
        mode: RELEASE_PROVIDER_MODE,
      },
      ...(SIMULATED_SCREENING[subject.reference] ?? CLEARED),
    };
  }
}
