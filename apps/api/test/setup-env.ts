/**
 * Runs before each HTTP-level test file, before AppModule is imported.
 *
 * These tests use a real PostgreSQL (started with `pnpm db:up` locally, a
 * service container in CI) and their own database, so they can never touch
 * development data. The values are set here, not read from apps/api/.env.
 */
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgres://whitebank:whitebank@localhost:5432/whitebank_test';
process.env.APP_ENV = 'test';
