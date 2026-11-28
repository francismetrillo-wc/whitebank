import { isRoleAllowed } from './roles.guard';
import { STAFF_ROLES } from './staff';

describe('isRoleAllowed', () => {
  it('refuses every role when a route declares nothing', () => {
    for (const role of STAFF_ROLES) {
      expect(isRoleAllowed(undefined, role)).toBe(false);
    }
  });

  it('refuses every role when a route declares an empty list', () => {
    for (const role of STAFF_ROLES) {
      expect(isRoleAllowed([], role)).toBe(false);
    }
  });

  it('allows exactly the roles a route declares', () => {
    const allowed = ['APPROVER'] as const;

    expect(isRoleAllowed(allowed, 'APPROVER')).toBe(true);
    expect(isRoleAllowed(allowed, 'LOAN_OFFICER')).toBe(false);
    expect(isRoleAllowed(allowed, 'LOAN_OPS')).toBe(false);
    expect(isRoleAllowed(allowed, 'LOAN_OPS_SUPERVISOR')).toBe(false);
  });

  it('does not treat the supervisor as a kind of loan operations user', () => {
    // Roles are compared exactly. Nothing is inherited from a similar name.
    expect(isRoleAllowed(['LOAN_OPS'], 'LOAN_OPS_SUPERVISOR')).toBe(false);
  });

  it('refuses a request that has no user', () => {
    expect(isRoleAllowed(STAFF_ROLES, undefined)).toBe(false);
  });
});
