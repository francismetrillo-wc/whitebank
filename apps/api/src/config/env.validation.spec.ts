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

  describe('how long a stream of changes stays open', () => {
    it('is five minutes when nothing is given, and a whole number of milliseconds when one is', () => {
      expect(validateEnv(valid).CHANGE_STREAM_MAX_MS).toBe(300_000);
      expect(
        validateEnv({ ...valid, CHANGE_STREAM_MAX_MS: '100' })
          .CHANGE_STREAM_MAX_MS,
      ).toBe(100);
    });

    it.each(['soon', '0', '99', '-1', '2.5'])(
      'refuses %j, naming the variable',
      (value) => {
        expect(() =>
          validateEnv({ ...valid, CHANGE_STREAM_MAX_MS: value }),
        ).toThrow(/CHANGE_STREAM_MAX_MS/);
      },
    );
  });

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
  describe('the edition (ADR-005 R1)', () => {
    const two = {
      ...valid,
      EDITION: '2.0',
      CUSTOMER_PROFILE_URL: 'http://customer-profile:4004',
      FRAUD_CHECK_URL: 'http://fraud-check:4005',
      ESIGNATURE_URL: 'http://e-signature:4006',
      CHANNEL_API_KEY: 'k'.repeat(32),
    };
    const twoWithout = (name: keyof typeof two): Record<string, unknown> => {
      const env: Record<string, unknown> = { ...two };
      delete env[name];
      return env;
    };

    it('is 1.0 when none is given, and needs nothing of edition 2.0', () => {
      expect(validateEnv(valid).EDITION).toBe('1.0');
    });

    it('is 2.0 when stated, with the three addresses and a credential of 32 characters', () => {
      expect(validateEnv(two).EDITION).toBe('2.0');
    });

    it.each(['3.0', '2', 'two', ''])(
      'refuses to start with the edition %j, naming it',
      (value) => {
        expect(() => validateEnv({ ...valid, EDITION: value })).toThrow(
          /EDITION/,
        );
      },
    );

    it.each([
      'CUSTOMER_PROFILE_URL',
      'FRAUD_CHECK_URL',
      'ESIGNATURE_URL',
    ] as const)(
      'refuses to start as edition 2.0 without %s, naming it',
      (name) => {
        expect(() => validateEnv(twoWithout(name))).toThrow(new RegExp(name));
        expect(() => validateEnv({ ...two, [name]: 'not an address' })).toThrow(
          new RegExp(name),
        );
      },
    );

    it('refuses to start as edition 2.0 with a credential of 31 characters, or none, naming it', () => {
      expect(() =>
        validateEnv({ ...two, CHANNEL_API_KEY: 'k'.repeat(31) }),
      ).toThrow(/CHANNEL_API_KEY/);
      expect(() => validateEnv(twoWithout('CHANNEL_API_KEY'))).toThrow(
        /CHANNEL_API_KEY/,
      );
    });

    it('refuses a credential that a bearer token could not carry', () => {
      expect(() =>
        validateEnv({ ...two, CHANNEL_API_KEY: `${'k'.repeat(31)} ` }),
      ).toThrow(/CHANNEL_API_KEY/);
    });
  });
});
