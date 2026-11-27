import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  const valid = { DATABASE_URL: 'postgres://user:pass@localhost:5432/db' };

  it('applies defaults for the optional variables', () => {
    const env = validateEnv(valid);

    expect(env.PORT).toBe(3001);
    expect(env.APP_ENV).toBe('local');
  });

  it('converts PORT from the string the process environment gives it', () => {
    expect(validateEnv({ ...valid, PORT: '4000' }).PORT).toBe(4000);
  });

  it('refuses to start without DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('refuses an environment name it does not know', () => {
    expect(() => validateEnv({ ...valid, APP_ENV: 'production' })).toThrow(
      /APP_ENV/,
    );
  });

  it('refuses a PORT that is not a valid port number', () => {
    expect(() => validateEnv({ ...valid, PORT: '70000' })).toThrow(/PORT/);
  });
});
