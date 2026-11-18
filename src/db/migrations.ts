import { migration001 } from './schema/001_initial_schema.sql';
import { IDatabase, Migration } from './types';

export const allMigrations: Migration[] = [migration001];

export async function runMigrations(db: IDatabase): Promise<void> {
  // Ensure foreign keys are enabled
  await db.execAsync('PRAGMA foreign_keys = ON;');

  // Ensure migration tracking table exists
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at_utc_ms INTEGER NOT NULL
    );
  `);

  // Query already applied versions
  const appliedRows = await db.getAllAsync<{ version: number }>(
    'SELECT version FROM schema_migrations ORDER BY version ASC;'
  );
  const appliedVersions = new Set(appliedRows.map((r) => r.version));

  // Sort migrations by version
  const pending = allMigrations
    .filter((m) => !appliedVersions.has(m.version))
    .sort((a, b) => a.version - b.version);

  if (pending.length === 0) {
    return;
  }

  // Run each pending migration in order
  for (const migration of pending) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.sql);
      await db.runAsync(
        'INSERT INTO schema_migrations (version, name, applied_at_utc_ms) VALUES (?, ?, ?);',
        migration.version,
        migration.name,
        Date.now()
      );
    });
  }
}

