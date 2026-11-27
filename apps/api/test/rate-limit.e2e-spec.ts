import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import type { ProblemDetails } from '../src/common/problem-details';

/** Spec: openspec/changes/add-staff-sign-in/specs/staff-access/spec.md */
describe('Rate limiting (HTTP, real PostgreSQL)', () => {
  const LIMIT = 5;
  const original = process.env.RATE_LIMIT_PER_MINUTE;
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.RATE_LIMIT_PER_MINUTE = String(LIMIT);

    // Loaded here and not imported at the top of the file, because the
    // application reads its configuration when its module is first loaded.
    const { Test } =
      jest.requireActual<typeof import('@nestjs/testing')>('@nestjs/testing');
    const { AppModule } =
      jest.requireActual<typeof import('../src/app.module')>(
        '../src/app.module',
      );
    const { configureApp } =
      jest.requireActual<typeof import('../src/app.setup')>('../src/app.setup');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    process.env.RATE_LIMIT_PER_MINUTE = original;
  });

  it('refuses the sixth health check in a minute when the limit is five', async () => {
    for (let call = 1; call <= LIMIT; call++) {
      await request(app.getHttpServer()).get('/api/health').expect(200);
    }

    const response = await request(app.getHttpServer())
      .get('/api/health')
      .expect(429);

    expect(response.headers['content-type']).toMatch(
      /application\/problem\+json/,
    );
    expect(response.body as ProblemDetails).toMatchObject({
      type: '/problems/rate-limited',
      status: 429,
      instance: '/api/health',
    });
  });
});
