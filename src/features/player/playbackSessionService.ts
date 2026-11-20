import { IDatabase } from '../../db/types';
import { ClockSnapshot } from '../../native/clock/types';
import { DailyWindowRepository } from '../../repositories/dailyWindowRepository';
import { MediaRepository } from '../../repositories/mediaRepository';
import { PlaybackRepository } from '../../repositories/playbackRepository';
import { DAILY_BUDGET_CAP_MS } from '../allowance/policyEngine';

export interface PlaybackProgressResult {
  deltaMs: number;
  totalSessionMs: number;
  totalDailyUsedMs: number;
  remainingDailyBudgetMs: number;
  isCapExhausted: boolean;
}

export class PlaybackSessionService {
  private playbackRepo: PlaybackRepository;
  private windowRepo: DailyWindowRepository;
  private mediaRepo: MediaRepository;

  constructor(private db: IDatabase) {
    this.playbackRepo = new PlaybackRepository(db);
    this.windowRepo = new DailyWindowRepository(db);
    this.mediaRepo = new MediaRepository(db);
  }

  /**
   * Records active playback progress using monotonic elapsed realtime deltas.
   * Clamps strictly to remaining daily allowance to never exceed 4,800,000 ms.
   */
  async recordPlaybackProgress(
    sessionId: string,
    segmentId: string,
    clockSnapshot: ClockSnapshot,
    mediaPositionMs: number
  ): Promise<PlaybackProgressResult> {
    return this.db.withTransactionAsync(async () => {
      const segment = await this.playbackRepo.getSegmentById(segmentId);
      if (!segment) {
        throw new Error(`Segment not found: ${segmentId}`);
      }

      const session = await this.playbackRepo.getSessionById(sessionId);
      if (!session) {
        throw new Error(`Session not found: ${sessionId}`);
      }

      // Compute monotonic delta since last progress checkpoint
      const lastElapsed = segment.end_elapsed_realtime_ms ?? segment.start_elapsed_realtime_ms;
      const rawDeltaMs = Math.max(0, clockSnapshot.elapsedRealtimeMs - lastElapsed);

      let effectiveDeltaMs = rawDeltaMs;
      let totalDailyUsedMs = 0;
      let remainingDailyBudgetMs = Infinity;
      let isCapExhausted = false;

      if (session.mode === 'standard' && session.daily_window_id) {
        const window = await this.windowRepo.getWindowById(session.daily_window_id);
        if (window) {
          const remainingBefore = Math.max(0, DAILY_BUDGET_CAP_MS - window.used_playback_ms);
          effectiveDeltaMs = Math.min(rawDeltaMs, remainingBefore);
          totalDailyUsedMs = window.used_playback_ms + effectiveDeltaMs;
          remainingDailyBudgetMs = Math.max(0, DAILY_BUDGET_CAP_MS - totalDailyUsedMs);
          isCapExhausted = totalDailyUsedMs >= DAILY_BUDGET_CAP_MS;

          // Update daily window used ms
          await this.windowRepo.updateWindow(window.id, {
            used_playback_ms: totalDailyUsedMs,
          });
        }
      }

      // Update segment
      const updatedSegmentActual = segment.actual_playback_ms + effectiveDeltaMs;
      await this.playbackRepo.updateSegment(segmentId, {
        actual_playback_ms: updatedSegmentActual,
        end_elapsed_realtime_ms: clockSnapshot.elapsedRealtimeMs,
        end_wall_utc_ms: clockSnapshot.wallUtcMs,
      });

      // Update session
      const updatedSessionTotal = session.total_playback_ms + effectiveDeltaMs;
      await this.playbackRepo.updateSession(sessionId, {
        total_playback_ms: updatedSessionTotal,
        last_position_ms: mediaPositionMs,
      });

      // Update media item playback position
      await this.mediaRepo.updatePlaybackPosition(session.media_item_id, mediaPositionMs);

      return {
        deltaMs: effectiveDeltaMs,
        totalSessionMs: updatedSessionTotal,
        totalDailyUsedMs,
        remainingDailyBudgetMs,
        isCapExhausted,
      };
    });
  }

  /**
   * Resumes playback by starting a new segment in an existing active session.
   */
  async startNewSegment(sessionId: string, clockSnapshot: ClockSnapshot): Promise<string> {
    const session = await this.playbackRepo.getSessionById(sessionId);
    if (!session || session.ended_at_utc_ms !== null) {
      throw new Error(`Cannot start segment: session ${sessionId} is closed`);
    }

    const newSegmentId = `seg_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    await this.playbackRepo.createSegment({
      id: newSegmentId,
      session_id: sessionId,
      boot_count: clockSnapshot.bootCount,
      start_wall_utc_ms: clockSnapshot.wallUtcMs,
      end_wall_utc_ms: null,
      start_elapsed_realtime_ms: clockSnapshot.elapsedRealtimeMs,
      end_elapsed_realtime_ms: null,
      actual_playback_ms: 0,
      close_reason: null,
    });

    return newSegmentId;
  }

  /**
   * Closes an active segment upon pause, seek, background, or error.
   */
  async closeSegment(
    segmentId: string,
    reason: string,
    clockSnapshot: ClockSnapshot
  ): Promise<void> {
    const segment = await this.playbackRepo.getSegmentById(segmentId);
    if (!segment || segment.end_wall_utc_ms !== null) return;

    await this.playbackRepo.updateSegment(segmentId, {
      end_wall_utc_ms: clockSnapshot.wallUtcMs,
      end_elapsed_realtime_ms: clockSnapshot.elapsedRealtimeMs,
      close_reason: reason,
    });
  }

  /**
   * Ends an active playback session cleanly.
   */
  async closeSession(
    sessionId: string,
    reason: string,
    clockSnapshot: ClockSnapshot,
    finalMediaPositionMs?: number
  ): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      const activeSegment = await this.playbackRepo.getActiveSegment(sessionId);
      if (activeSegment) {
        await this.closeSegment(activeSegment.id, reason, clockSnapshot);
      }

      await this.playbackRepo.updateSession(sessionId, {
        ended_at_utc_ms: clockSnapshot.wallUtcMs,
        end_reason: reason,
        last_position_ms: finalMediaPositionMs,
      });

      const session = await this.playbackRepo.getSessionById(sessionId);
      if (session && finalMediaPositionMs !== undefined) {
        await this.mediaRepo.updatePlaybackPosition(session.media_item_id, finalMediaPositionMs);
      }
    });
  }

  /**
   * Recovers any open sessions and segments orphaned by app termination or reboot.
   */
  async recoverOrphanedSessions(clockSnapshot: ClockSnapshot): Promise<number> {
    return this.playbackRepo.closeOrphanedSessionsAndSegments(clockSnapshot.wallUtcMs, 'crash_recovery');
  }
}

