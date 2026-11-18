import { IDatabase } from '../db/types';
import { BlockedAttempt } from './types';

export class BlockedAttemptsRepository {
  constructor(private db: IDatabase) {}

  async recordBlockedAttempt(attempt: Omit<BlockedAttempt, 'id'> & { id?: string }): Promise<BlockedAttempt> {
    const id = attempt.id || `blocked_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const created: BlockedAttempt = {
      ...attempt,
      id,
    };

    await this.db.runAsync(
      `INSERT INTO blocked_attempts (
        id, media_item_id, attempted_at_utc_ms, daily_window_id, attempt_type, reason_code, details_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
      created.id,
      created.media_item_id,
      created.attempted_at_utc_ms,
      created.daily_window_id,
      created.attempt_type,
      created.reason_code,
      created.details_json
    );

    return created;
  }

  async getBlockedAttempts(limit: number = 50): Promise<BlockedAttempt[]> {
    return this.db.getAllAsync<BlockedAttempt>(
      'SELECT * FROM blocked_attempts ORDER BY attempted_at_utc_ms DESC LIMIT ?;',
      limit
    );
  }

  async getBlockedAttemptsCount(): Promise<number> {
    const row = await this.db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) as count FROM blocked_attempts;'
    );
    return row ? Number(row.count) : 0;
  }
}

