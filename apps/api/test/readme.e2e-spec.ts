import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp, setupApiDocs } from '../src/app.setup';
import { PROBLEM_TYPES } from '../src/common/problem-details';
import { REASONS_V2 } from '../src/decisioning/policy/policy-v2';
import { REASONS } from '../src/decisioning/policy/reason-codes';

/**
 * The README's API section is checked against the API itself, so the two
 * cannot drift apart: every route the API serves is in the README's table,
 * and the table lists no route that does not exist.
 */
describe('README (API section)', () => {
  const readme = readFileSync(
    join(__dirname, '..', '..', '..', 'README.md'),
    'utf8',
  );
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    // The API reference is the API's own list of its routes.
    setupApiDocs(app, 'local');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists exactly the routes the API serves', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);
    const document = response.body as {
      paths: Record<string, Record<string, unknown>>;
    };
    const served = Object.entries(document.paths)
      .flatMap(([path, methods]) =>
        Object.keys(methods).map(
          // The README writes a route parameter as :id, the reference as {id}.
          (method) =>
            `${method.toUpperCase()} ${path.replace(/\{(\w+)\}/g, ':$1')}`,
        ),
      )
      .sort();

    const documented = [
      ...readme.matchAll(
        /^\| `((?:GET|POST|PATCH|PUT|DELETE) \/api\/[^`]+)` \|/gm,
      ),
    ]
      .map((match) => match[1])
      .sort();

    expect(documented).toEqual(served);
  });

  it('names every refusal type the API can answer with', () => {
    const named = new Set(
      [...readme.matchAll(/`(\/problems\/[a-z-]+)`/g)].map((match) => match[1]),
    );

    for (const type of Object.values(PROBLEM_TYPES)) {
      if (type === PROBLEM_TYPES.blank) continue;
      expect([type, named.has(type)]).toEqual([type, true]);
    }
  });

  it('names every reason code a decision can give', () => {
    const named = new Set(
      [...readme.matchAll(/`([KDR]-[A-Z-]+)`/g)].map((match) => match[1]),
    );

    // Version 1's twelve, and the four that version 2 adds in edition 2.0.
    expect([...named].sort()).toEqual(
      [
        ...new Set([...Object.keys(REASONS), ...Object.keys(REASONS_V2)]),
      ].sort(),
    );
  });
});
