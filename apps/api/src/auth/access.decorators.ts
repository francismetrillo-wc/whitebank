import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import {
  type AuthenticatedRequest,
  type AuthenticatedUser,
  type Role,
  STAFF_ROLES,
} from './staff';

export const IS_PUBLIC = 'access:public';
export const ALLOWED_ROLES = 'access:roles';

/**
 * Every route must carry exactly one of these three. A route with none is
 * refused by the roles guard (ADR-002 R1: access is denied by default).
 */

/** No session needed. Only sign-in and the health check may use this. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Only a caller with one of these roles may call the route. */
export const Roles = (...roles: Role[]) => SetMetadata(ALLOWED_ROLES, roles);

/**
 * Any signed-in staff member may call the route. The borrower's app is not
 * staff, and is not admitted (ADR-005 R5).
 */
export const AnyRole = () => SetMetadata(ALLOWED_ROLES, STAFF_ROLES);

/**
 * The roles a route allows, or undefined when it declares none. A list on
 * the method wins over one on its controller class.
 */
export function allowedRoles(
  reflector: Reflector,
  context: ExecutionContext,
): readonly Role[] | undefined {
  return reflector.getAllAndOverride<readonly Role[] | undefined>(
    ALLOWED_ROLES,
    [context.getHandler(), context.getClass()],
  );
}

/**
 * Whether a route may be called without a session. Both guards ask this.
 *
 * It is true only when @Public() is on the route method itself and no role
 * rule applies to that route, from the method or from its controller class.
 * Three ways a mistake could otherwise open a route are closed here:
 * - @Public() on a controller class does nothing, so it cannot quietly make
 *   a role-restricted route in that class public.
 * - A method marked both @Public() and @Roles(...) contradicts itself, and is
 *   treated as restricted.
 * - So is a method marked @Public() inside a controller that restricts the
 *   whole class to some roles.
 */
export function isPublicRoute(
  reflector: Reflector,
  context: ExecutionContext,
): boolean {
  const markedPublic =
    reflector.get<boolean | undefined>(IS_PUBLIC, context.getHandler()) ===
    true;
  return markedPublic && allowedRoles(reflector, context) === undefined;
}

/** The signed-in user, set on the request by the authentication guard. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
