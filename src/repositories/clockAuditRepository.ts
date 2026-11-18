import { IDatabase } from '../db/types';
import { ClockAuditEvent } from './types';

export class ClockAuditRepository {
  constructor(private db: IDatabase) {}

  async recordClockAuditEvent(
    event: Omit<ClockAuditEvent, 'id'> & { id?: string }
  ): Promise<ClockAuditEvent> {
    const id = event.id || `audit_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const created: ClockAuditEvent = {
      ...event,
      id,
    };

    await this.db.runAsync(
      `INSERT INTO clock_audit_events (
        id, event_at_utc_ms, boot_count, wall_utc_ms, elapsed_realtime_ms, event_type, delta_ms, details_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      created.id,
      created.event_at_utc_ms,
      created.boot_count,
      created.wall_utc_ms,
      created.elapsed_realtime_ms,
      created.event_type,
      created.delta_ms,
      created.details_json
    );

    return created;
  }

  async getRecentEvents(limit: number = 20): Promise<ClockAuditEvent[]> {
    return this.db.getAllAsync<ClockAuditEvent>(
      'SELECT * FROM clock_audit_events ORDER BY event_at_utc_ms DESC LIMIT ?;',
      limit
    );
  }
}

