import * as SQLite from 'expo-sqlite';
import { runMigrations } from './migrations';
import { IDatabase } from './types';

let dbInstance: IDatabase | null = null;
let initPromise: Promise<IDatabase> | null = null;

export const DB_NAME = 'reelguard.db';

export async function getDatabase(): Promise<IDatabase> {
  if (dbInstance) {
    return dbInstance;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      // SQLite PRAGMAs: enforce foreign keys and write-ahead log for crash safety
      await db.execAsync('PRAGMA foreign_keys = ON;');
      await db.execAsync('PRAGMA journal_mode = WAL;');

      // Run pending migrations
      await runMigrations(db as unknown as IDatabase);

      dbInstance = db as unknown as IDatabase;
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

