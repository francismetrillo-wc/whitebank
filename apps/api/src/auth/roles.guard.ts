import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { allowedRoles, isPublicRoute } from './access.decorators';
import { notPermitted } from './auth.problems';
import type { AuthenticatedRequest, StaffRole } from './staff';

/**
 * Second global guard: may this role do this? Runs after the authentication
 * guard on every route.
 *
 * Access is denied by default. A route that declares no allowed roles is
 * refused, so forgetting to protect a route cannot open it.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (isPublicRoute(this.reflector, context)) return true;

    const allowed = allowedRoles(this.reflector, context);
    const role = context.switchToHttp().getRequest<AuthenticatedRequest>()
      .user?.role;

    if (!isRoleAllowed(allowed, role)) {
      throw notPermitted(
        allowed === undefined
          ? 'This action has no access rule, so it is refused.'
          : 'Your role cannot do this.',
      );
    }
    return true;
  }
}

/** The whole decision, kept as a pure function so it can be tested exhaustively. */
export function isRoleAllowed(
  allowed: readonly StaffRole[] | undefined,
  role: StaffRole | undefined,
): boolean {
  return allowed !== undefined && role !== undefined && allowed.includes(role);
}
