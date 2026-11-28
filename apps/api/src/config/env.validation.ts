// The type conversion below reads decorator metadata, so this module loads the
// polyfill itself instead of relying on NestJS having loaded it first.
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

/** Where this instance is running. Shown in the UI so nobody mistakes a demo for anything else. */
export const APP_ENVIRONMENTS = ['local', 'test', 'demo'] as const;
export type AppEnvironment = (typeof APP_ENVIRONMENTS)[number];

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
