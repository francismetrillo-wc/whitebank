import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  const valid = {
    DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
    APP_ENV: 'demo',
    DEMO_PASSWORD: 'a-demo-password',
  };
  const without = (name: keyof typeof valid): Record<string, unknown> => {
    const env: Record<string, unknown> = { ...valid };
    delete env[name];
    return env;
  };

  it('applies defaults for the optional variables', () => {
    const env = validateEnv(valid);

    expect(env.PORT).toBe(3001);
    expect(env.RATE_LIMIT_PER_MINUTE).toBe(600);
    expect(env.PROVIDER_TIMEOUT_MS).toBe(3000);
  });

  it.each(['0', '-1', 'soon', '2.5'])(
    'refuses a waiting time of %j for external services',
    (value) => {
      expect(() =>
        validateEnv({ ...valid, PROVIDER_TIMEOUT_MS: value }),
      ).toThrow(/PROVIDER_TIMEOUT_MS/);
    },
  );

  it('accepts a waiting time given in milliseconds', () => {
    expect(
      validateEnv({ ...valid, PROVIDER_TIMEOUT_MS: '250' }).PROVIDER_TIMEOUT_MS,
    ).toBe(250);
  });

  it('refuses to start without APP_ENV: the environment is never assumed', () => {
    // "local" switches on the API reference, which needs no session. A
    // default would open it wherever the variable was forgotten.
    expect(() => validateEnv(without('APP_ENV'))).toThrow(/APP_ENV/);
  });

  it('converts numbers from the strings the process environment gives it', () => {
    const env = validateEnv({
      ...valid,
      PORT: '4000',
      RATE_LIMIT_PER_MINUTE: '5',
    });

    expect(env.PORT).toBe(4000);
    expect(env.RATE_LIMIT_PER_MINUTE).toBe(5);
  });

  it('refuses to start without DATABASE_URL', () => {
    expect(() => validateEnv(without('DATABASE_URL'))).toThrow(/DATABASE_URL/);
  });

  it('refuses to start without a demo password: there is no built-in one', () => {
    expect(() => validateEnv(without('DEMO_PASSWORD'))).toThrow(
      /DEMO_PASSWORD/,
    );
  });

  it('refuses a demo password shorter than eight characters', () => {
    expect(() => validateEnv({ ...valid, DEMO_PASSWORD: 'short' })).toThrow(
      /DEMO_PASSWORD/,
    );
  });

  it('refuses an environment name it does not know', () => {
    expect(() => validateEnv({ ...valid, APP_ENV: 'production' })).toThrow(
      /APP_ENV/,
    );
  });

  it('refuses a PORT that is not a valid port number', () => {
    expect(() => validateEnv({ ...valid, PORT: '70000' })).toThrow(/PORT/);
  });

  it('refuses a rate limit of zero', () => {
    expect(() => validateEnv({ ...valid, RATE_LIMIT_PER_MINUTE: '0' })).toThrow(
      /RATE_LIMIT_PER_MINUTE/,
    );
  });
});
