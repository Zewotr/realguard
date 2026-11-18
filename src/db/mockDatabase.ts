import { IDatabase, RunResult } from './types';

/**
 * In-memory Mock Database conforming to IDatabase for Jest test environments.
 * Stores tables in memory and supports basic SQL operations, transactions, and queries.
 */
export class MockDatabase implements IDatabase {
  public tables: Map<string, Map<any, Record<string, any>>> = new Map();
  public executedQueries: string[] = [];
  public lastInsertRowId: number = 0;

  private inTransaction: boolean = false;
  private transactionSnapshot: Map<string, Map<any, Record<string, any>>> | null = null;

  async execAsync(sql: string): Promise<void> {
    this.executedQueries.push(sql);
    // Split statements
    const statements = sql
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    for (const stmt of statements) {
      await this.runStatement(stmt, []);
    }
  }

  async runAsync(sql: string, ...params: any[]): Promise<RunResult> {
    this.executedQueries.push(sql);
    return this.runStatement(sql.trim(), params);
  }

  async getAllAsync<T = any>(sql: string, ...params: any[]): Promise<T[]> {
    this.executedQueries.push(sql);
    return this.queryStatement<T>(sql.trim(), params);
  }

  async getFirstAsync<T = any>(sql: string, ...params: any[]): Promise<T | null> {
    const results = await this.getAllAsync<T>(sql, ...params);
    return results.length > 0 ? results[0] : null;
  }

  async withTransactionAsync<T>(action: () => Promise<T>): Promise<T> {
    if (this.inTransaction) {
      return action();
    }

    this.inTransaction = true;
    this.snapshot();

    try {
      const result = await action();
      this.inTransaction = false;
      this.transactionSnapshot = null;
      return result;
    } catch (error) {
      this.rollback();
      this.inTransaction = false;
      throw error;
    }
  }

  private snapshot(): void {
    const copy = new Map<string, Map<any, Record<string, any>>>();
    for (const [tbl, rows] of this.tables.entries()) {
      const rowsCopy = new Map<any, Record<string, any>>();
      for (const [k, v] of rows.entries()) {
        rowsCopy.set(k, { ...v });
      }
      copy.set(tbl, rowsCopy);
    }
    this.transactionSnapshot = copy;
  }

  private rollback(): void {
    if (this.transactionSnapshot) {
      this.tables = this.transactionSnapshot;
      this.transactionSnapshot = null;
    }
  }

  private getTable(name: string): Map<any, Record<string, any>> {
    const normalized = name.toLowerCase();
    if (!this.tables.has(normalized)) {
      this.tables.set(normalized, new Map());
    }
    return this.tables.get(normalized)!;
  }

  private async runStatement(sql: string, params: any[]): Promise<RunResult> {
    const cleanSql = sql.replace(/;+$/, '').replace(/\s+/g, ' ').trim();

    if (cleanSql.toUpperCase().startsWith('CREATE TABLE')) {
      const match = cleanSql.match(/CREATE TABLE\s+(?:IF NOT EXISTS\s+)?([a-zA-Z0-9_]+)/i);
      if (match) {
        this.getTable(match[1]);
      }
      return { lastInsertRowId: 0, changes: 0 };
    }

    if (cleanSql.toUpperCase().startsWith('PRAGMA') || cleanSql.toUpperCase().startsWith('CREATE INDEX')) {
      return { lastInsertRowId: 0, changes: 0 };
    }

    if (cleanSql.toUpperCase().startsWith('INSERT')) {
      return this.handleInsert(cleanSql, params);
    }

    if (cleanSql.toUpperCase().startsWith('UPDATE')) {
      return this.handleUpdate(cleanSql, params);
    }

    if (cleanSql.toUpperCase().startsWith('DELETE')) {
      return this.handleDelete(cleanSql, params);
    }

    return { lastInsertRowId: 0, changes: 0 };
  }

  private handleInsert(sql: string, params: any[]): RunResult {
    const match = sql.match(/INSERT\s+(?:OR\s+\w+\s+)?INTO\s+([a-zA-Z0-9_]+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i);
    if (!match) {
      return { lastInsertRowId: 0, changes: 0 };
    }

    const tableName = match[1];
    const columns = match[2].split(',').map((c) => c.trim().toLowerCase());
    const table = this.getTable(tableName);

    const row: Record<string, any> = {};
    columns.forEach((col, idx) => {
      row[col] = params[idx] !== undefined ? params[idx] : null;
    });

    // Check unique constraints (e.g. id, event_key, month_key)
    const primaryKey = row.id ?? row.version ?? row[columns[0]];
    if (tableName.toLowerCase() === 'points_ledger' && row.event_key) {
      for (const existing of table.values()) {
        if (existing.event_key === row.event_key) {
          throw new Error(`UNIQUE constraint failed: points_ledger.event_key`);
        }
      }
    }
    if (tableName.toLowerCase() === 'flex_passes' && row.month_key) {
      for (const existing of table.values()) {
        if (existing.month_key === row.month_key) {
          throw new Error(`UNIQUE constraint failed: flex_passes.month_key`);
        }
      }
    }

    table.set(primaryKey, row);
    this.lastInsertRowId++;
    return { lastInsertRowId: this.lastInsertRowId, changes: 1 };
  }

  private handleUpdate(sql: string, params: any[]): RunResult {
    const match = sql.match(/UPDATE\s+([a-zA-Z0-9_]+)\s+SET\s+(.+?)(?:\s+WHERE\s+(.+))?$/i);
    if (!match) {
      return { lastInsertRowId: 0, changes: 0 };
    }

    const tableName = match[1];
    const setClause = match[2];
    const whereClause = match[3];

    const table = this.getTable(tableName);
    const setPairs = setClause.split(',').map((s) => s.trim());

    let paramIdx = 0;
    const updates: Record<string, any> = {};
    for (const pair of setPairs) {
      const col = pair.split('=')[0].trim().toLowerCase();
      updates[col] = params[paramIdx++];
    }

    let changes = 0;
    for (const [key, row] of table.entries()) {
      if (this.matchesWhere(row, whereClause, params.slice(paramIdx))) {
        Object.assign(row, updates);
        changes++;
      }
    }

    return { lastInsertRowId: 0, changes };
  }

  private handleDelete(sql: string, params: any[]): RunResult {
    const match = sql.match(/DELETE\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+WHERE\s+(.+))?$/i);
    if (!match) {
      return { lastInsertRowId: 0, changes: 0 };
    }

    const tableName = match[1];
    const whereClause = match[2];
    const table = this.getTable(tableName);

    let changes = 0;
    for (const [key, row] of Array.from(table.entries())) {
      if (this.matchesWhere(row, whereClause, params)) {
        table.delete(key);
        changes++;
      }
    }

    return { lastInsertRowId: 0, changes };
  }

  private queryStatement<T>(sql: string, params: any[]): T[] {
    const cleanSql = sql.replace(/;+$/, '').replace(/\s+/g, ' ').trim();
    const match = cleanSql.match(/SELECT\s+(.+?)\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+WHERE\s+(.+?))?(?:\s+ORDER\s+BY\s+(.+?))?(?:\s+LIMIT\s+(\d+))?$/i);
    if (!match) {
      return [];
    }

    const selectCols = match[1].trim();
    const tableName = match[2].trim();
    const whereClause = match[3];
    const orderBy = match[4];
    const limit = match[5] ? parseInt(match[5], 10) : undefined;

    const table = this.getTable(tableName);
    let rows: Record<string, any>[] = Array.from(table.values());

    if (whereClause) {
      rows = rows.filter((r) => this.matchesWhere(r, whereClause, params));
    }

    if (orderBy) {
      const [col, dir] = orderBy.trim().split(/\s+/);
      const isDesc = dir && dir.toUpperCase() === 'DESC';
      const colNorm = col.toLowerCase();
      rows.sort((a, b) => {
        const va = a[colNorm];
        const vb = b[colNorm];
        if (va < vb) return isDesc ? 1 : -1;
        if (va > vb) return isDesc ? -1 : 1;
        return 0;
      });
    }

    if (limit !== undefined) {
      rows = rows.slice(0, limit);
    }

    if (selectCols === '*') {
      return rows as unknown as T[];
    }

    // Handle COUNT(*) or SUM(...)
    if (selectCols.toUpperCase().includes('COUNT(*)')) {
      return [{ count: rows.length }] as unknown as T[];
    }
    if (selectCols.toUpperCase().includes('SUM(')) {
      const sumMatch = selectCols.match(/SUM\(([a-zA-Z0-9_]+)\)/i);
      const sumCol = sumMatch ? sumMatch[1].toLowerCase() : '';
      const total = rows.reduce((acc, r) => acc + (Number(r[sumCol]) || 0), 0);
      return [{ total }] as unknown as T[];
    }

    const cols = selectCols.split(',').map((c) => c.trim().toLowerCase());
    return rows.map((r) => {
      const projected: Record<string, any> = {};
      for (const col of cols) {
        projected[col] = r[col];
      }
      return projected as unknown as T;
    });
  }

  private matchesWhere(row: Record<string, any>, whereClause?: string, params?: any[]): boolean {
    if (!whereClause) return true;

    // Simple WHERE clause parsing for id = ? or col = ? or col IS NULL
    const parts = whereClause.split(/\s+AND\s+/i);
    let paramIdx = 0;

    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed === '1=1') {
        continue;
      }
      if (trimmed.includes('=')) {
        const [col, rawVal] = trimmed.split('=').map((s) => s.trim());
        const colNorm = col.toLowerCase();
        let expectedVal: any;

        if (rawVal === '?') {
          expectedVal = params && params[paramIdx++];
        } else {
          expectedVal = rawVal.replace(/^'|'$/g, '');
        }

        if (String(row[colNorm]) !== String(expectedVal)) {
          return false;
        }
      } else if (trimmed.toUpperCase().includes('IS NULL')) {
        const col = trimmed.split(/\s+/)[0].trim().toLowerCase();
        if (row[col] !== null && row[col] !== undefined) {
          return false;
        }
      } else if (trimmed.toUpperCase().includes('IS NOT NULL')) {
        const col = trimmed.split(/\s+/)[0].trim().toLowerCase();
        if (row[col] === null || row[col] === undefined) {
          return false;
        }
      }
    }

    return true;
  }
}
