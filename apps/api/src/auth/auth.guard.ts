import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isPublicRoute } from './access.decorators';
import { notSignedIn } from './auth.problems';
import { AuthService } from './auth.service';
import type { AuthenticatedRequest } from './staff';

/**
 * First global guard: who is calling? Runs on every route. Unless the route
 * is public, the request must carry, as `Authorization: Bearer <token>`,
 * a valid session token or, in edition 2.0, the channel's credential.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (isPublicRoute(this.reflector, context)) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = bearerToken(request.headers.authorization);
    // The channel's credential first, then a session: a token is one or
    // the other, never both.
    const user = token
      ? ((await this.auth.authenticateChannel(token)) ??
        (await this.auth.authenticate(token)))
      : null;
    if (!token || !user) throw notSignedIn();

    request.user = user;
    request.sessionToken = token;
    return true;
  }
}

/** The token from an "Authorization: Bearer <token>" header, or null. */
export function bearerToken(header: string | undefined): string | null {
  const match = /^Bearer ([A-Za-z0-9_-]+)$/.exec(header ?? '');
  return match ? match[1] : null;
}
