import { Inject, Injectable, Optional } from '@nestjs/common';
import { Edition } from '../../config/edition';
import { POLICY_V1 } from './policy-v1';
import { POLICY_V2 } from './policy-v2';
import type { Policy } from './policy.types';

/**
 * Every policy version that has ever decided an application, and which one
 * decides new ones.
 *
 * A new decision uses `current()`: v1 in edition 1.0, v2 in edition 2.0
 * (ADR-005 R2). A replay uses `byVersion()` with the version stored on the
 * record, so an old decision is always re-run under the rules it was made
 * with (ADR-003 R3, R5), in either edition: both versions are held in
 * both. Old versions stay here for as long as their records must be
 * replayable.
 */
@Injectable()
export class PolicyRegistry {
  protected readonly versions = new Map<string, Policy>([
    [POLICY_V1.version, POLICY_V1],
    [POLICY_V2.version, POLICY_V2],
  ]);

  /**
   * Asked which edition this is. Set by the container; absent when the
   * registry is made by hand, which then decides as edition 1.0 does.
   */
  @Optional()
  @Inject(Edition)
  protected readonly edition?: Edition;

  current(): Policy {
    return this.edition?.hasBorrowerJourney ? POLICY_V2 : POLICY_V1;
  }

  byVersion(version: string): Policy | undefined {
    return this.versions.get(version);
  }
}
