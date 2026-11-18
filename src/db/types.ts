/**
 * Database abstraction interface.
 * Matches expo-sqlite SQLiteDatabase API so that both native expo-sqlite
 * and test implementations satisfy IDatabase.
 */

export interface RunResult {
  lastInsertRowId: number;
  changes: number;
}

export interface IDatabase {
  /**
   * Execute multiple SQL statements separated by semicolons.
   */
  execAsync(sql: string): Promise<void>;

  /**
   * Execute a single SQL statement with optional parameters and return execution summary.
   */
  runAsync(sql: string, ...params: any[]): Promise<RunResult>;

  /**
   * Execute a query and return all matching rows.
   */
  getAllAsync<T = any>(sql: string, ...params: any[]): Promise<T[]>;

  /**
   * Execute a query and return the first matching row, or null if none.
   */
  getFirstAsync<T = any>(sql: string, ...params: any[]): Promise<T | null>;

  /**
   * Execute a callback inside an atomic transaction.
   */
  withTransactionAsync<T>(action: () => Promise<T>): Promise<T>;
}

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

