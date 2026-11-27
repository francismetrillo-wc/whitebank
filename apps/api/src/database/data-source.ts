import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './typeorm.config';

/**
 * Data source for the TypeORM command line only (pnpm migration:generate,
 * migration:run, migration:revert). The running API builds its connection in
 * AppModule from the same options.
 */
if (!process.env.DATABASE_URL && existsSync('.env')) {
  process.loadEnvFile('.env');
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL is not set. Copy apps/api/.env.example to apps/api/.env first.',
  );
}

export default new DataSource({
  ...buildDataSourceOptions(databaseUrl),
  entities: [join(__dirname, '..', '**', '*.entity{.ts,.js}')],
});
