import * as SQLite from 'expo-sqlite';
import { runMigrations } from './migrations';
import { IDatabase } from './types';

let dbInstance: IDatabase | null = null;
let initPromise: Promise<IDatabase> | null = null;

export const DB_NAME = 'reelguard.db';

class SQLiteDatabaseAdapter implements IDatabase {
  private inTransaction = false;

  constructor(private rawDb: SQLite.SQLiteDatabase) {}

  async runAsync(sql: string, ...params: any[]): Promise<SQLite.SQLiteRunResult> {
    return this.rawDb.runAsync(sql, ...params);
  }

  async getAllAsync<T>(sql: string, ...params: any[]): Promise<T[]> {
    return this.rawDb.getAllAsync<T>(sql, ...params);
  }

  async getFirstAsync<T>(sql: string, ...params: any[]): Promise<T | null> {
    return this.rawDb.getFirstAsync<T>(sql, ...params);
  }

  async execAsync(sql: string): Promise<void> {
    return this.rawDb.execAsync(sql);
  }

  async withTransactionAsync<T>(action: () => Promise<T>): Promise<T> {
    if (this.inTransaction) {
      return await action();
    }

    this.inTransaction = true;
    let result!: T;
    try {
      await this.rawDb.withTransactionAsync(async () => {
        result = await action();
      });
      return result;
    } finally {
      this.inTransaction = false;
    }
  }
}

export async function getDatabase(): Promise<IDatabase> {
  if (dbInstance) {
    return dbInstance;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      const rawDb = await SQLite.openDatabaseAsync(DB_NAME);
      // SQLite PRAGMAs: enforce foreign keys and write-ahead log for crash safety
      await rawDb.execAsync('PRAGMA foreign_keys = ON;');
      await rawDb.execAsync('PRAGMA journal_mode = WAL;');

      const adapter = new SQLiteDatabaseAdapter(rawDb);

      // Run pending migrations
      await runMigrations(adapter);

      dbInstance = adapter;
      return dbInstance;
    } catch (error) {
      initPromise = null;
      throw error;
    }
  })();

  return initPromise;
}

/**
 * Set an explicit database instance (e.g., during tests).
 */
export function setDatabaseForTesting(db: IDatabase | null): void {
  dbInstance = db;
  initPromise = db ? Promise.resolve(db) : null;
}

