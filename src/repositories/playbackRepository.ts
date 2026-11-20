import { IDatabase } from '../db/types';
import { PlaybackSession, PlaybackSegment } from './types';

export class PlaybackRepository {
  constructor(private db: IDatabase) {}

  async createSession(session: Omit<PlaybackSession, 'created_at_utc_ms'>): Promise<PlaybackSession> {
    const now = Date.now();
    const created: PlaybackSession = {
      ...session,
      created_at_utc_ms: now,
    };

    await this.db.runAsync(
      `INSERT INTO playback_sessions (
        id, media_item_id, daily_window_id, mode,
        started_at_utc_ms, ended_at_utc_ms, total_playback_ms,
        last_position_ms, end_reason, created_at_utc_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      created.id,
      created.media_item_id,
      created.daily_window_id,
      created.mode,
      created.started_at_utc_ms,
      created.ended_at_utc_ms,
      created.total_playback_ms,
      created.last_position_ms,
      created.end_reason,
      created.created_at_utc_ms
    );

    return created;
  }

  async getSessionById(id: string): Promise<PlaybackSession | null> {
    return this.db.getFirstAsync<PlaybackSession>(
      'SELECT * FROM playback_sessions WHERE id = ?;',
      id
    );
  }

  async getActiveSession(): Promise<PlaybackSession | null> {
    return this.db.getFirstAsync<PlaybackSession>(
      'SELECT * FROM playback_sessions WHERE ended_at_utc_ms IS NULL ORDER BY started_at_utc_ms DESC LIMIT 1;'
    );
  }

  async updateSession(
    id: string,
    updates: Partial<Omit<PlaybackSession, 'id' | 'created_at_utc_ms'>>
  ): Promise<void> {
    const current = await this.getSessionById(id);
    if (!current) {
      throw new Error(`PlaybackSession not found: ${id}`);
    }

    const updated = { ...current, ...updates };
    await this.db.runAsync(
      `UPDATE playback_sessions SET
        ended_at_utc_ms = ?,
        total_playback_ms = ?,
        last_position_ms = ?,
        end_reason = ?
      WHERE id = ?;`,
      updated.ended_at_utc_ms,
      updated.total_playback_ms,
      updated.last_position_ms,
      updated.end_reason,
      id
    );
  }

  async createSegment(segment: PlaybackSegment): Promise<PlaybackSegment> {
    await this.db.runAsync(
      `INSERT INTO playback_segments (
        id, session_id, boot_count, start_wall_utc_ms, end_wall_utc_ms,
        start_elapsed_realtime_ms, end_elapsed_realtime_ms, actual_playback_ms, close_reason
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      segment.id,
      segment.session_id,
      segment.boot_count,
      segment.start_wall_utc_ms,
      segment.end_wall_utc_ms,
      segment.start_elapsed_realtime_ms,
      segment.end_elapsed_realtime_ms,
      segment.actual_playback_ms,
      segment.close_reason
    );

    return segment;
  }

  async getSegmentById(id: string): Promise<PlaybackSegment | null> {
    return this.db.getFirstAsync<PlaybackSegment>(
      'SELECT * FROM playback_segments WHERE id = ?;',
      id
    );
  }

  async getActiveSegment(sessionId: string): Promise<PlaybackSegment | null> {
    return this.db.getFirstAsync<PlaybackSegment>(
      'SELECT * FROM playback_segments WHERE session_id = ? AND end_wall_utc_ms IS NULL ORDER BY start_wall_utc_ms DESC LIMIT 1;',
      sessionId
    );
  }

  async getSegmentsForSession(sessionId: string): Promise<PlaybackSegment[]> {
    return this.db.getAllAsync<PlaybackSegment>(
      'SELECT * FROM playback_segments WHERE session_id = ? ORDER BY start_wall_utc_ms ASC;',
      sessionId
    );
  }

  async updateSegment(
    id: string,
    updates: Partial<Omit<PlaybackSegment, 'id' | 'session_id'>>
  ): Promise<void> {
    const current = await this.getSegmentById(id);
    if (!current) {
      throw new Error(`PlaybackSegment not found: ${id}`);
    }

    const updated = { ...current, ...updates };
    await this.db.runAsync(
      `UPDATE playback_segments SET
        end_wall_utc_ms = ?,
        end_elapsed_realtime_ms = ?,
        actual_playback_ms = ?,
        close_reason = ?
      WHERE id = ?;`,
      updated.end_wall_utc_ms,
      updated.end_elapsed_realtime_ms,
      updated.actual_playback_ms,
      updated.close_reason,
      id
    );
  }

  /**
   * Closes any unclosed sessions and segments left open due to process termination or reboot.
   */
  async closeOrphanedSessionsAndSegments(closeWallUtcMs: number, reason: string = 'crash_recovery'): Promise<number> {
    let closedCount = 0;
    const activeSessions = await this.db.getAllAsync<PlaybackSession>(
      'SELECT * FROM playback_sessions WHERE ended_at_utc_ms IS NULL;'
    );

    for (const session of activeSessions) {
      const activeSegment = await this.getActiveSegment(session.id);
      if (activeSegment) {
        await this.updateSegment(activeSegment.id, {
          end_wall_utc_ms: closeWallUtcMs,
          end_elapsed_realtime_ms: activeSegment.start_elapsed_realtime_ms + activeSegment.actual_playback_ms,
          close_reason: reason,
        });
      }
      await this.updateSession(session.id, {
        ended_at_utc_ms: closeWallUtcMs,
        end_reason: reason,
      });
      closedCount++;
    }

    return closedCount;
  }
}

