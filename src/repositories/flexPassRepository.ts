import { IDatabase } from '../db/types';
import { FlexPass } from './types';

export class FlexPassRepository {
  constructor(private db: IDatabase) {}

  async getPassByMonthKey(monthKey: string): Promise<FlexPass | null> {
    return this.db.getFirstAsync<FlexPass>(
      'SELECT * FROM flex_passes WHERE month_key = ?;',
      monthKey
    );
  }

  async getActivePass(nowUtcMs: number): Promise<FlexPass | null> {
    return this.db.getFirstAsync<FlexPass>(
      'SELECT * FROM flex_passes WHERE status = ? AND expires_at_utc_ms > ? LIMIT 1;',
      'active',
      nowUtcMs
    );
  }

  async getAllPasses(): Promise<FlexPass[]> {
    return this.db.getAllAsync<FlexPass>(
      'SELECT * FROM flex_passes ORDER BY activated_at_utc_ms DESC;'
    );
  }

  async createPass(pass: Omit<FlexPass, 'created_at_utc_ms'>): Promise<FlexPass> {
    const now = Date.now();
    const created: FlexPass = {
      ...pass,
      created_at_utc_ms: now,
    };

    await this.db.runAsync(
      `INSERT INTO flex_passes (
        id, month_key, time_zone_id, activated_at_utc_ms, expires_at_utc_ms, status, created_at_utc_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
      created.id,
      created.month_key,
      created.time_zone_id,
      created.activated_at_utc_ms,
      created.expires_at_utc_ms,
      created.status,
      created.created_at_utc_ms
    );

    return created;
  }

  async expirePass(id: string): Promise<void> {
    await this.db.runAsync(
      'UPDATE flex_passes SET status = ? WHERE id = ?;',
      'expired',
      id
    );
  }
}

