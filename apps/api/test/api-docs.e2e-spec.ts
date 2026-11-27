import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp, setupApiDocs } from '../src/app.setup';
import type { ProblemDetails } from '../src/common/problem-details';
import type { AppEnvironment } from '../src/config/env.validation';

/**
 * Spec: openspec/changes/add-staff-sign-in/specs/staff-access/spec.md
 * ("API reference only in the local environment").
 *
 * The reference is served outside the guards, so wherever it is mounted it
 * is public. It may therefore exist only in a developer's local run.
 */
describe('API reference (HTTP, real PostgreSQL)', () => {
  /** Starts the API and mounts the reference the way main.ts does for this environment. */
  async function startAs(
    environment: AppEnvironment,
  ): Promise<INestApplication<App>> {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const app = moduleRef.createNestApplication<INestApplication<App>>();
    configureApp(app);
    setupApiDocs(app, environment);
    await app.init();
    return app;
  }

  it('is served in the local environment, and describes the sign-in route', async () => {
    const app = await startAs('local');
    try {
      await request(app.getHttpServer()).get('/api/docs').expect(200);

      const response = await request(app.getHttpServer())
        .get('/api/docs-json')
        .expect(200);
      const document = response.body as { paths: Record<string, unknown> };
      expect(Object.keys(document.paths)).toContain('/api/auth/sign-in');
    } finally {
      await app.close();
    }
  });

  it.each<AppEnvironment>(['demo', 'test'])(
    'does not exist in the %s environment',
    async (environment) => {
      const app = await startAs(environment);
      try {
        for (const path of ['/api/docs', '/api/docs-json']) {
          const response = await request(app.getHttpServer())
            .get(path)
            .expect(404);
          expect((response.body as ProblemDetails).status).toBe(404);
        }
      } finally {
        await app.close();
      }
    },
  );
});
