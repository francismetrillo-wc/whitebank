import { PolicyRegistry } from './policy-registry';
import { POLICY_V1 } from './policy-v1';
import type { Policy } from './policy.types';

describe('PolicyRegistry', () => {
  it('decides new applications with v1 and can find v1 by its version', () => {
    const registry = new PolicyRegistry();

    expect(registry.current().version).toBe('v1');
    expect(registry.byVersion('v1')).toBe(POLICY_V1);
  });

  it('has no answer for a version that never existed', () => {
    expect(new PolicyRegistry().byVersion('v0')).toBeUndefined();
  });

  it('keeps an old version callable when a newer one becomes current', () => {
    // How a later release adds v2: beside v1, never in place of it.
    const v2: Policy = {
      version: 'v2',
      decide: (inputs) => ({
        ...POLICY_V1.decide(inputs),
        policyVersion: 'v2',
      }),
    };
    class RegistryWithV2 extends PolicyRegistry {
      constructor() {
        super();
        this.versions.set(v2.version, v2);
      }
      current(): Policy {
        return v2;
      }
    }
    const registry = new RegistryWithV2();

    expect(registry.current().version).toBe('v2');
    expect(registry.byVersion('v1')).toBe(POLICY_V1);
    expect(registry.byVersion('v2')).toBe(v2);
  });
});
