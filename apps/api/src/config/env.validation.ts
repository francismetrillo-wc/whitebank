// The type conversion below reads decorator metadata, so this module loads the
// polyfill itself instead of relying on NestJS having loaded it first.
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateIf,
  validateSync,
} from 'class-validator';

/** Where this instance is running. Shown in the UI so nobody mistakes a demo for anything else. */
export const APP_ENVIRONMENTS = ['local', 'test', 'demo'] as const;
export type AppEnvironment = (typeof APP_ENVIRONMENTS)[number];

/**
 * Which build of the system this instance is (ADR-005 R1). `1.0` carries a
 * loan from a staff member's form to a booked loan. `2.0` adds the
 * borrower's journey through systems simulated outside lending.
 */
export const EDITIONS = ['1.0', '2.0'] as const;
export type EditionName = (typeof EDITIONS)[number];

const inEditionTwo = (env: EnvironmentVariables) => env.EDITION === '2.0';
const SERVICE_URL = { require_tld: false, protocols: ['http', 'https'] };

/**
 * Every environment variable the API reads. Anything not listed here is not
 * configuration. See apps/api/.env.example for a documented copy.
 */
export class EnvironmentVariables {
  /** PostgreSQL connection string. Required: there is no safe default. */
  @IsString()
  @IsNotEmpty()
  DATABASE_URL!: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3001;

  /**
   * Required, with no default. `local` switches on the API reference, which
   * is served without a session, so the environment is never assumed: a
   * forgotten variable stops the start-up instead of opening that route.
   */
  @IsIn(APP_ENVIRONMENTS)
  APP_ENV!: AppEnvironment;

  /**
   * The password every seeded demo user signs in with. Required, with no
   * default, so it is never a value baked into the code. Stored only hashed.
   */
  @IsString()
  @MinLength(8)
  DEMO_PASSWORD!: string;

  /** Requests one client may make per minute before being refused with 429. */
  @IsInt()
  @Min(1)
  RATE_LIMIT_PER_MINUTE: number = 600;

  /**
   * How long, in milliseconds, an external service is waited for before it
   * is treated as not answering. The simulators answer at once, so this is
   * only reached when a timeout is being simulated.
   */
  @IsInt()
  @Min(1)
  PROVIDER_TIMEOUT_MS: number = 3000;

  /**
   * How long, in milliseconds, a stream of changes stays open before it
   * ends by itself, so that the session is checked again when the console
   * opens the next one. Edition 2.0 only: edition 1.0 has no such stream.
   */
  @IsInt()
  @Min(100)
  CHANGE_STREAM_MAX_MS: number = 300_000;

  /**
   * The edition. `1.0` when unset, so that a forgotten variable gives the
   * proven behaviour; any other value stops the start (ADR-005 R1).
   */
  @IsIn(EDITIONS, { message: 'EDITION must be 1.0 or 2.0' })
  EDITION: EditionName = '1.0';

  /**
   * Where the simulated services outside lending answer. Edition 2.0 only,
   * and required there: each is a service of this repository, never a real
   * provider (ADR-005 R6).
   */
  @ValidateIf(inEditionTwo)
  @IsUrl(SERVICE_URL, {
    message: 'CUSTOMER_PROFILE_URL must be the address of the service',
  })
  CUSTOMER_PROFILE_URL?: string;

  @ValidateIf(inEditionTwo)
  @IsUrl(SERVICE_URL, {
    message: 'FRAUD_CHECK_URL must be the address of the service',
  })
  FRAUD_CHECK_URL?: string;

  @ValidateIf(inEditionTwo)
  @IsUrl(SERVICE_URL, {
    message: 'ESIGNATURE_URL must be the address of the service',
  })
  ESIGNATURE_URL?: string;

  /**
   * The credential the borrower's app's backend sends as a bearer token
   * (ADR-005 R5). Edition 2.0 only, and required there: at least 32
   * characters, of those a bearer token may hold.
   */
  @ValidateIf(inEditionTwo)
  @IsString({ message: 'CHANNEL_API_KEY must be set in edition 2.0' })
  @MinLength(32, {
    message: 'CHANNEL_API_KEY must be at least 32 characters',
  })
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message: 'CHANNEL_API_KEY may hold letters, digits, - and _ only',
  })
  CHANNEL_API_KEY?: string;
}

/**
 * Checked once at start-up. A missing or malformed variable stops the process
 * with a message naming it, instead of failing later on the first request.
 */
export function validateEnv(
  raw: Record<string, unknown>,
): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, raw, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(env, { skipMissingProperties: false });

  if (errors.length > 0) {
    const details = errors
      .map((error) => Object.values(error.constraints ?? {}).join(', '))
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return env;
}
