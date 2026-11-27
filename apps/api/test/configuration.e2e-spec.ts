/**
 * README: "The API checks its variables at start-up and refuses to boot if
 * one is missing or invalid."
 *
 * The unit tests in src/config prove the checking function. These prove it
 * is wired into the application: the real AppModule cannot be started with a
 * bad environment. Each case loads a fresh copy of the module, because the
 * environment is read when the module is first loaded.
 */
describe('API start-up configuration', () => {
  const touched = ['APP_ENV', 'DATABASE_URL'] as const;
  const original = new Map(touched.map((name) => [name, process.env[name]]));

  afterEach(() => {
    for (const [name, value] of original) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  /** Starts the application module the way main.ts does, in a fresh module registry. */
  function startApi(): Promise<unknown> {
    let starting: Promise<unknown> = Promise.resolve();
    jest.isolateModules(() => {
      const { Test } =
        jest.requireActual<typeof import('@nestjs/testing')>('@nestjs/testing');
      const { AppModule } =
        jest.requireActual<typeof import('../src/app.module')>(
          '../src/app.module',
        );
      starting = Test.createTestingModule({ imports: [AppModule] }).compile();
    });
    return starting;
  }

  it('refuses to start with an environment name it does not know', async () => {
    process.env.APP_ENV = 'production';

    await expect(startApi()).rejects.toThrow(
      /Invalid environment configuration.*APP_ENV/,
    );
  });

  it('refuses to start with an empty DATABASE_URL', async () => {
    process.env.DATABASE_URL = '';

    await expect(startApi()).rejects.toThrow(
      /Invalid environment configuration.*DATABASE_URL/,
    );
  });
});
