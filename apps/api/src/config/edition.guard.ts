import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PROBLEM_TYPES, ProblemException } from '../common/problem-details';
import { Edition } from './edition';

export const EDITION_TWO_ONLY = 'edition:two-only';

/**
 * Marks a route, or every route of a controller, as one that exists only in
 * edition 2.0.
 */
export const EditionTwoOnly = () => SetMetadata(EDITION_TWO_ONLY, true);

/**
 * A global guard that runs before the caller is looked at. In edition 1.0
 * it answers a route of edition 2.0 as if it were not there: status 404,
 * whoever calls and whatever the request carries, so that edition 1.0 does
 * not reveal what it lacks (ADR-005 R3).
 */
@Injectable()
export class EditionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly edition: Edition,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const twoOnly = this.reflector.getAllAndOverride<boolean | undefined>(
      EDITION_TWO_ONLY,
      [context.getHandler(), context.getClass()],
    );
    if (twoOnly && !this.edition.hasBorrowerJourney) {
      throw new ProblemException(
        404,
        PROBLEM_TYPES.notFound,
        'Not found',
        'There is nothing at this address.',
      );
    }
    return true;
  }
}
