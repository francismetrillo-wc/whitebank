import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { rateLimited } from './auth.problems';

/**
 * The library's rate-limit guard, changed in one way: a refused request gets
 * this API's own problem type instead of the library's default error.
 */
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  protected throwThrottlingException(): Promise<void> {
    throw rateLimited();
  }
}
