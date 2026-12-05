import process from 'node:process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Migrator } from 'kysely/migration';

import { createPostgresPool } from './PostgresConnection.js';
import { createKyselyDatabase } from './KyselyDatabase.js';
import { SqlMigrationProvider } from '../migrations/SqlMigrationProvider.js';

async function runMigrations(): Promise<void> {
  process.loadEnvFile();

  const pool = createPostgresPool();
  const db = createKyselyDatabase(pool);

  try {
    const srcDirectory = fileURLToPath(
      new URL('../../../', import.meta.url),
    );

    const provider = new SqlMigrationProvider([
      join(
        srcDirectory,
        'shared-kernel/infrastructure/migrations',
      ),
      join(
        srcDirectory,
        'purchase-context/infrastructure/migrations',
      ),
    ]);

    const migrator = new Migrator({
      db,
      provider,
    });

    const { error, results } = await migrator.migrateToLatest();

    results?.forEach((result) => {
      console.log(
        `${result.status}: ${result.migrationName} (${result.direction})`,
      );
    });

    if (error) {
      throw error;
    }

    console.log('Database migrations completed successfully.');
  } finally {
    await db.destroy();
  }
}

runMigrations().catch((error: unknown) => {
  console.error('Database migration failed:', error);
  process.exitCode = 1;
});
