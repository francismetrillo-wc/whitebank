import { Global, Injectable, Module } from '@nestjs/common';

/**
 * The only source of "now" in the API. Anything that depends on the time
 * (session expiry now, due dates later) asks this, so a test can replace it
 * and a stored record can be reproduced.
 */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}

@Global()
@Module({ providers: [Clock], exports: [Clock] })
export class ClockModule {}
