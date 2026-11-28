/**
 * Runs before each HTTP-level test file, once Jest is ready.
 *
 * These tests start the real API against a real PostgreSQL and hash real
 * passwords, so a file's set-up is real work. On its own that takes well
 * under a second. In CI the same machine is running the lint, the unit tests
 * and both builds at the same time, and there the whole suite has taken
 * eight times longer than it does alone: long enough for one file's set-up
 * to pass Jest's default limit of five seconds and fail every test in it.
 *
 * This is how long a step may run before it is treated as hung. It changes
 * no assertion: a test that gets a wrong answer still fails at once.
 */
jest.setTimeout(30_000);
