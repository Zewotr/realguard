import { IDatabase } from '../db/types';
import { DailyWindow } from './types';

export class DailyWindowRepository {
  constructor(private db: IDatabase) {}

  async getLatestWindow(): Promise<DailyWindow | null> {
    return this.db.getFirstAsync<DailyWindow>(
      'SELECT * FROM daily_windows ORDER BY window_start_utc_ms DESC LIMIT 1;'
    );
  }

  async getWindowById(id: string): Promise<DailyWindow | null> {
    return this.db.getFirstAsync<DailyWindow>(
      'SELECT * FROM daily_windows WHERE id = ?;',
      id
    );
  }

  async getWindowForTimestamp(timestampUtcMs: number): Promise<DailyWindow | null> {
    return this.db.getFirstAsync<DailyWindow>(
      'SELECT * FROM daily_windows WHERE window_start_utc_ms <= ? AND window_end_utc_ms > ? LIMIT 1;',
      timestampUtcMs,
      timestampUtcMs
    );
  }

  async getAllWindows(limit: number = 100): Promise<DailyWindow[]> {
    return this.db.getAllAsync<DailyWindow>(
      'SELECT * FROM daily_windows ORDER BY window_start_utc_ms DESC LIMIT ?;',
      limit
    );
  }

  async getClosedWindows(limit: number = 100): Promise<DailyWindow[]> {
    return this.db.getAllAsync<DailyWindow>(
      "SELECT * FROM daily_windows WHERE status IN ('closed', 'planned_exception', 'clock_review') ORDER BY window_start_utc_ms DESC LIMIT ?;",
      limit
    );
  }

  async createWindow(window: Omit<DailyWindow, 'created_at_utc_ms' | 'updated_at_utc_ms'>): Promise<DailyWindow> {
    const now = Date.now();
    const created: DailyWindow = {
      ...window,
      created_at_utc_ms: now,
      updated_at_utc_ms: now,
    };

    await this.db.runAsync(
      `INSERT INTO daily_windows (
        id, window_start_utc_ms, window_end_utc_ms, local_date_key,
        time_zone_id, reset_minute_of_day, consumed_media_id, pending_media_id,
        pending_expires_at_utc_ms, used_playback_ms, status,
        compliant_evaluated_at_utc_ms, created_at_utc_ms, updated_at_utc_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      created.id,
      created.window_start_utc_ms,
      created.window_end_utc_ms,
      created.local_date_key,
      created.time_zone_id,
      created.reset_minute_of_day,
      created.consumed_media_id,
      created.pending_media_id,
      created.pending_expires_at_utc_ms,
      created.used_playback_ms,
      created.status,
      created.compliant_evaluated_at_utc_ms,
      created.created_at_utc_ms,
      created.updated_at_utc_ms
    );

    return created;
  }

  async updateWindow(id: string, updates: Partial<Omit<DailyWindow, 'id' | 'created_at_utc_ms'>>): Promise<void> {
    const current = await this.getWindowById(id);
    if (!current) {
      throw new Error(`DailyWindow not found: ${id}`);
    }

    const now = Date.now();
    const updated = {
      ...current,
      ...updates,
      updated_at_utc_ms: now,
    };

    await this.db.runAsync(
      `UPDATE daily_windows SET
        consumed_media_id = ?,
        pending_media_id = ?,
        pending_expires_at_utc_ms = ?,
        used_playback_ms = ?,
        status = ?,
        compliant_evaluated_at_utc_ms = ?,
        updated_at_utc_ms = ?
      WHERE id = ?;`,
      updated.consumed_media_id,
      updated.pending_media_id,
      updated.pending_expires_at_utc_ms,
      updated.used_playback_ms,
      updated.status,
      updated.compliant_evaluated_at_utc_ms,
      now,
      id
    );
  }
}

