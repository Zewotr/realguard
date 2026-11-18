import { IDatabase } from '../db/types';
import { PointsLedgerEntry } from './types';

export class PointsLedgerRepository {
  constructor(private db: IDatabase) {}

  /**
   * Idempotently records an XP event.
   * Returns true if newly inserted, false if the event_key was already recorded.
   */
  async recordPointsEvent(
    entry: Omit<PointsLedgerEntry, 'id' | 'created_at_utc_ms'> & { id?: string }
  ): Promise<boolean> {
    const existing = await this.db.getFirstAsync<PointsLedgerEntry>(
      'SELECT id FROM points_ledger WHERE event_key = ?;',
      entry.event_key
    );

    if (existing) {
      return false;
    }

    const id = entry.id || `xp_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const now = Date.now();

    await this.db.runAsync(
      `INSERT INTO points_ledger (
        id, event_key, event_type, points_delta, source_window_id, created_at_utc_ms, metadata_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
      id,
      entry.event_key,
      entry.event_type,
      entry.points_delta,
      entry.source_window_id,
      now,
      entry.metadata_json
    );

    return true;
  }

  async getTotalXp(): Promise<number> {
    const row = await this.db.getFirstAsync<{ total: number }>(
      'SELECT SUM(points_delta) as total FROM points_ledger;'
    );
    return row && row.total !== null ? Number(row.total) : 0;
  }

  async getPointsHistory(limit: number = 50): Promise<PointsLedgerEntry[]> {
    return this.db.getAllAsync<PointsLedgerEntry>(
      'SELECT * FROM points_ledger ORDER BY created_at_utc_ms DESC LIMIT ?;',
      limit
    );
  }
}

