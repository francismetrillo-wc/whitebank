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
process.env.DEMO_PASSWORD = 'test-demo-password';
// High enough that no test is refused by accident. The rate-limit test sets its own.
process.env.RATE_LIMIT_PER_MINUTE = '100000';
// Long, so that an answer that comes is never taken for no answer, however
// slow the machine: in CI these tests run beside the lint, the unit tests
// and both builds. (At a fifth of a second, a simulated service that
// answered a little late was treated as unavailable, and tests that had
// nothing to do with timeouts failed now and then.) A test of a simulated
// timeout, which never answers at all, shortens the wait for its one
// request with `withShortWait` (test/support/api.ts), to two seconds.
process.env.PROVIDER_TIMEOUT_MS = '10000';
