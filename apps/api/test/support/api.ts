import type { INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import type { SignInResponse } from '../../src/auth/sign-in.dto';
import { Clock } from '../../src/common/clock';

export type TestApi = INestApplication<App>;

/** The demo password the tests run with (set in test/setup-env.ts). */
export const demoPassword = (): string => process.env.DEMO_PASSWORD ?? '';

export interface StartOptions {
  /**
   * Routes that exist only in a test, to give it a route with a particular
   * access rule. The global guards apply to them like any real route.
   */
  controllers?: Type[];
  /** Replaces the API's clock, for tests about time. */
  clock?: Clock;
}

/**
 * Starts the real application against the test database, configured exactly
 * as main.ts configures it.
 */
export async function startApi(options: StartOptions = {}): Promise<TestApi> {
  const builder = Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  });
  if (options.clock) builder.overrideProvider(Clock).useValue(options.clock);

  const app = (await builder.compile()).createNestApplication<TestApi>();
  configureApp(app);
  await app.init();
  return app;
}

/** A clock a test can set. */
export class TestClock extends Clock {
  constructor(private current: Date) {
    super();
  }

  now(): Date {
    return new Date(this.current);
  }

  set(moment: Date): void {
    this.current = moment;
  }
}

/** Signs a seeded user in over HTTP and returns the session. */
export async function signIn(
  app: TestApi,
  username: string,
): Promise<SignInResponse> {
  const response = await request(app.getHttpServer())
    .post('/api/auth/sign-in')
    .send({ username, password: demoPassword() })
    .expect(200);
  return response.body as SignInResponse;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
