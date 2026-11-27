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

  @IsIn(APP_ENVIRONMENTS)
  APP_ENV: AppEnvironment = 'local';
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
