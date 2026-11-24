import { SCHEMA_V1_SQL } from './schema';
import { seedInitialData } from './seed';
import type { SQLiteExecutor } from './types';

export const DATABASE_NAME = 'wood_calc_local.db';
export const CURRENT_SCHEMA_VERSION = 1;

interface Migration {
  version: number;
  name: string;
  up: (db: SQLiteExecutor) => Promise<void>;
}

const MIGRATIONS: ReadonlyArray<Migration> = [
  {
    version: 1,
    name: 'initial_schema_and_seed',
    up: async (db) => {
      await db.execAsync(SCHEMA_V1_SQL);
      await seedInitialData(db);
    },
  },
];

export async function initializeDatabase(db: SQLiteExecutor): Promise<void> {
  // PRAGMA foreign_keys is per-connection in SQLite; run unconditionally before checking user_version.
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync('PRAGMA journal_mode = WAL;');

  const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let currentVersion = versionRow?.user_version ?? 0;

  if (currentVersion >= CURRENT_SCHEMA_VERSION) {
    return;
  }

  for (const migration of MIGRATIONS) {
    if (migration.version > currentVersion) {
      await db.withTransactionAsync(async () => {
        await migration.up(db);
        await db.execAsync(`PRAGMA user_version = ${migration.version};`);
      });
      currentVersion = migration.version;
    }
  }
}
