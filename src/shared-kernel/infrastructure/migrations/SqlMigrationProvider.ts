
import { readdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { sql, type Kysely } from 'kysely';
import type {
  Migration,
  MigrationProvider,
} from 'kysely/migration';

export class SqlMigrationProvider implements MigrationProvider {
  constructor(private readonly migrationDirectories: string[]) {}

  async getMigrations(): Promise<Record<string, Migration>> {
    const migrations: Record<string, Migration> = {};

    for (const directory of this.migrationDirectories) {
      const entries = await readdir(directory, { withFileTypes: true });

      const sqlFiles = entries.filter(
        (entry) => entry.isFile() && entry.name.endsWith('.sql'),
      );

      for (const file of sqlFiles) {
        const name = basename(file.name, '.sql');
        const content = await readFile(join(directory, file.name), 'utf8');

        migrations[name] = {
          up: async (db: Kysely<unknown>) => {
            await sql.raw(content).execute(db);
          },
        };
      }
    }

    return migrations;
  }
}
