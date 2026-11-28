import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import type { ProblemDetails } from '../src/common/problem-details';

/**
 * Requests the framework refuses before any route runs. They are the
 * caller's mistake, so the answer is a 4xx problem document, never a 500.
 */
describe('Requests refused before a route is reached (HTTP)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers a body that is not valid JSON with a 400 problem document', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"amountCentavos":');

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(
      /application\/problem\+json/,
    );
    expect(response.body as ProblemDetails).toMatchObject({
      type: 'about:blank',
      title: 'Bad Request',
      status: 400,
      instance: '/api/health',
    });
  });

  it('answers a field containing the NUL character with a 400 naming the field, not a server error', async () => {
    // PostgreSQL cannot store NUL in text. Unchecked, this reached the user
    // lookup and failed there as a 500.
    const response = await request(app.getHttpServer())
      .post('/api/auth/sign-in')
      .send({ username: 'paolo\u0000tan', password: 'any-password' });

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(
      /application\/problem\+json/,
    );
    expect(response.body as ProblemDetails).toMatchObject({
      type: '/problems/validation-failed',
      status: 400,
      instance: '/api/auth/sign-in',
      errors: [
        { field: 'username', messages: ['must not contain the NUL character'] },
      ],
    });
  });

  it('answers a body nested thousands of levels deep with a 400, not a server error', async () => {
    // About 10 kB, well inside the size limit. Unchecked, the validation
    // library ran out of stack walking it and the request failed as a 500.
    const levels = 5_000;
    const body = `{"username":${'['.repeat(levels)}${']'.repeat(levels)},"password":"any-password"}`;

    const response = await request(app.getHttpServer())
      .post('/api/auth/sign-in')
      .set('Content-Type', 'application/json')
      .send(body);

    expect(response.status).toBe(400);
    const problem = response.body as ProblemDetails;
    expect(problem.type).toBe('/problems/validation-failed');
    expect(problem.errors).toHaveLength(1);
    expect(problem.errors?.[0].messages).toEqual(['is nested too deeply']);
    expect(problem.errors?.[0].field).toMatch(/^username(\.0)+$/);
  });

  it('answers a body over the size limit with a 413 problem document, not a server error', async () => {
    // The JSON body parser accepts 100 kB. This body is about 200 kB.
    const response = await request(app.getHttpServer())
      .post('/api/health')
      .send({ filler: 'x'.repeat(200_000) });

    expect(response.status).toBe(413);
    expect(response.headers['content-type']).toMatch(
      /application\/problem\+json/,
    );
    expect(response.body as ProblemDetails).toMatchObject({
      status: 413,
      instance: '/api/health',
    });
  });
});
