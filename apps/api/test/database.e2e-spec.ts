import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';

/**
 * AGENTS.md: "Schema changes go through migrations. `synchronize` stays off."
 * README: "The API applies pending database migrations when it starts."
 *
 * Checked on the connection the running API really uses, not on a config
 * object, so a setting changed anywhere on the way to it fails here.
 */
describe('Database schema management (real PostgreSQL)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  it('never lets the ORM alter tables from entity classes: synchronize is off', () => {
    // TypeORM treats a missing value as off.
    expect(dataSource.options.synchronize ?? false).toBe(false);
  });

  it('runs the migration runner when the API starts', async () => {
    expect(dataSource.options.migrationsRun).toBe(true);

    // The runner creates its bookkeeping table on its first run, even when
    // there is no migration to apply yet.
    const rows = await dataSource.query<{ name: string | null }[]>(
      `SELECT to_regclass('public.migrations')::text AS name`,
    );
    expect(rows).toEqual([{ name: 'migrations' }]);
  });
});
