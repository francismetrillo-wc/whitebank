import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';

/**
 * Database options shared by the running API and the migration CLI, so both
 * always see the same migrations.
 *
 * The schema changes only through migrations. `synchronize` stays off: letting
 * the ORM alter tables from entity classes is how constraints get lost.
 */
export function buildDataSourceOptions(databaseUrl: string): DataSourceOptions {
  return {
    type: 'postgres',
    url: databaseUrl,
    synchronize: false,
    // Matches .ts under ts-node and Jest, .js in the compiled build.
    migrations: [join(__dirname, 'migrations', '*{.ts,.js}')],
    // Pending migrations are applied when the API starts.
    migrationsRun: true,
  };
}
