import {
  Kysely,
  PostgresDialect,
} from 'kysely';
import type { Pool } from 'pg';

import type { Database } from './Database.js';

export function createKyselyDatabase(pool: Pool): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new PostgresDialect({
      pool,
    }),
  });
}
