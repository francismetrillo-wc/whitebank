import type { Edition } from '../../config/edition';
import { PolicyRegistry } from './policy-registry';
import { POLICY_V1 } from './policy-v1';
import { POLICY_V2 } from './policy-v2';

/**
 * Which policy decides in which edition, and that every version stays
 * replayable in both (ADR-003 R3, R5; ADR-005 R2).
 */
function registryIn(edition: '1.0' | '2.0' | null): PolicyRegistry {
  const registry = new PolicyRegistry();
  if (edition !== null) {
    // What the container does: it sets the property after construction.
    Object.assign(registry, {
      edition: {
        name: edition,
        hasBorrowerJourney: edition === '2.0',
      } as Edition,
    });
  }
  return registry;
}

describe('the policy registry, by edition', () => {
  it('decides with v1 in edition 1.0', () => {
    expect(registryIn('1.0').current()).toBe(POLICY_V1);
  });

  it('decides with v2 in edition 2.0', () => {
    expect(registryIn('2.0').current()).toBe(POLICY_V2);
  });

  it('decides with v1 when it is made by hand, with no edition to ask', () => {
    expect(registryIn(null).current()).toBe(POLICY_V1);
  });

  it.each(['1.0', '2.0', null] as const)(
    'holds both versions for replay in edition %s, and no other',
    (edition) => {
      const registry = registryIn(edition);

      expect(registry.byVersion('v1')).toBe(POLICY_V1);
      expect(registry.byVersion('v2')).toBe(POLICY_V2);
      expect(registry.byVersion('v3')).toBeUndefined();
    },
  );
});
