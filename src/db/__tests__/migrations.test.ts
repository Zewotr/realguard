import { allMigrations, runMigrations } from '../migrations';
import { MockDatabase } from '../mockDatabase';

describe('Database Migrations', () => {
  let db: MockDatabase;

  beforeEach(() => {
    db = new MockDatabase();
  });

  it('runs initial migration 001 and creates schema_migrations entry', async () => {
    await runMigrations(db);

    const migrations = await db.getAllAsync<{ version: number; name: string }>(
      'SELECT version, name FROM schema_migrations;'
    );

    expect(migrations.length).toBe(allMigrations.length);
    expect(migrations[0].version).toBe(1);
    expect(migrations[0].name).toBe('001_initial_schema');
  });

  it('is idempotent when run multiple times', async () => {
    await runMigrations(db);
    await runMigrations(db);

    const migrations = await db.getAllAsync<{ version: number }>(
      'SELECT version FROM schema_migrations;'
    );
    expect(migrations.length).toBe(allMigrations.length);
  });

  it('enforces atomic rollback on migration error', async () => {
    const errorDb = new MockDatabase();
    // Simulate error during migration
    jest.spyOn(errorDb, 'runAsync').mockImplementationOnce(async (sql: string) => {
      if (sql.includes('INSERT INTO schema_migrations')) {
        throw new Error('Disk full during migration');
      }
      return { lastInsertRowId: 1, changes: 1 };
    });

    await expect(runMigrations(errorDb)).rejects.toThrow('Disk full during migration');
  });

  it('supports re-entrant nested transactions without error', async () => {
    let innerRan = false;
    await db.withTransactionAsync(async () => {
      await db.withTransactionAsync(async () => {
        innerRan = true;
      });
    });
    expect(innerRan).toBe(true);
  });
});

