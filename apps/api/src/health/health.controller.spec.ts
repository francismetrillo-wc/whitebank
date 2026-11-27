import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
import type { EnvironmentVariables } from '../config/env.validation';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const config = {
    get: () => 'test',
  } as unknown as ConfigService<EnvironmentVariables, true>;

  function controllerWith(query: () => Promise<unknown>): HealthController {
    return new HealthController({ query } as unknown as DataSource, config);
  }

  it('reports ok, and that external services are simulated, when the database answers', async () => {
    const health = await controllerWith(() => Promise.resolve([])).check();

    expect(health).toMatchObject({
      status: 'ok',
      database: 'up',
      environment: 'test',
      externalServices: 'simulated',
    });
  });

  it('answers 503 when the database does not answer', async () => {
    const controller = controllerWith(() =>
      Promise.reject(new Error('connection refused')),
    );

    await expect(controller.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
