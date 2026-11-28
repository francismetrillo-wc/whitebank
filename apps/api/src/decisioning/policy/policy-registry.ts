import { Injectable } from '@nestjs/common';
import { POLICY_V1 } from './policy-v1';
import type { Policy } from './policy.types';

/**
 * Every policy version that has ever decided an application, and which one
 * decides new ones.
 *
 * A new decision uses `current()`. A replay uses `byVersion()` with the
 * version stored on the record, so an old decision is always re-run under
 * the rules it was made with (ADR-003 R3, R5). Old versions stay here for
 * as long as their records must be replayable.
 */
@Injectable()
export class PolicyRegistry {
  protected readonly versions = new Map<string, Policy>([
    [POLICY_V1.version, POLICY_V1],
  ]);

  current(): Policy {
    return POLICY_V1;
  }

  byVersion(version: string): Policy | undefined {
    return this.versions.get(version);
  }
}
