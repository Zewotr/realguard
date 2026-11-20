import { IDatabase } from '../../db/types';
import { ClockSnapshot } from '../../native/clock/types';
import { BlockedAttemptsRepository } from '../../repositories/blockedAttemptsRepository';
import { DailyWindowRepository } from '../../repositories/dailyWindowRepository';
import { FlexPassRepository } from '../../repositories/flexPassRepository';
import { MediaRepository } from '../../repositories/mediaRepository';
import { PlaybackRepository } from '../../repositories/playbackRepository';
import { DailyWindow, MediaItem } from '../../repositories/types';
import { ClockIntegrityGuard } from './clockIntegrityGuard';
import { DailyWindowService } from './dailyWindowService';

export const DAILY_BUDGET_CAP_MS = 4_800_000; // 80 minutes
export const PENDING_RESERVATION_DURATION_MS = 30_000; // 30 seconds

export type PlaybackBlockReason =
  | 'CLOCK_REVIEW_REQUIRED'
  | 'DAILY_TIME_EXHAUSTED'
  | 'DIFFERENT_ITEM_PENDING'
  | 'DIFFERENT_ITEM_ALREADY_CONSUMED'
  | 'MEDIA_NOT_READY'
  | 'MEDIA_NOT_FOUND';

export type PlaybackEligibilityResult =
  | {
      allowed: true;
      mode: 'standard';
      isPendingReservation: boolean;
      remainingBudgetMs: number;
      dailyWindowId: string;
      consumedMediaId: string | null;
    }
  | {
      allowed: true;
      mode: 'flex';
      isPendingReservation: false;
      remainingBudgetMs: number;
      flexPassId: string;
    }
  | {
      allowed: false;
      reason: PlaybackBlockReason;
      dailyWindowId?: string;
      consumedMediaId?: string | null;
      details?: string;
    };

export class PolicyEngine {
  private dailyWindowService: DailyWindowService;
  private clockGuard: ClockIntegrityGuard;

  constructor(
    private db: IDatabase,
    clockGuard?: ClockIntegrityGuard
  ) {
    this.dailyWindowService = new DailyWindowService(db);
    this.clockGuard = clockGuard || new ClockIntegrityGuard(db);
  }

  getClockGuard(): ClockIntegrityGuard {
    return this.clockGuard;
  }

  /**
   * Transactional playback eligibility decision conforming to SRS Section 7.3.
   */
  async requestPlayback(
    mediaId: string,
    clockSnapshot: ClockSnapshot
  ): Promise<PlaybackEligibilityResult> {
    const mediaRepo = new MediaRepository(this.db);
    const blockedRepo = new BlockedAttemptsRepository(this.db);
    const flexPassRepo = new FlexPassRepository(this.db);
    const windowRepo = new DailyWindowRepository(this.db);

    // 1. Verify media exists and is in ready state
    const mediaItem = await mediaRepo.getMediaItemById(mediaId);
    if (!mediaItem) {
      return { allowed: false, reason: 'MEDIA_NOT_FOUND' };
    }
    if (mediaItem.deleted_at_utc_ms !== null || mediaItem.import_status !== 'ready') {
      return { allowed: false, reason: 'MEDIA_NOT_READY' };
    }

    // 2. Clock integrity check
    await this.clockGuard.checkClock(clockSnapshot);
    if (this.clockGuard.isBlocked()) {
      await blockedRepo.recordBlockedAttempt({
        media_item_id: mediaId,
        attempted_at_utc_ms: clockSnapshot.wallUtcMs,
        daily_window_id: null,
        attempt_type: 'player_start',
        reason_code: 'CLOCK_REVIEW_REQUIRED',
        details_json: JSON.stringify({ reason: this.clockGuard.getBlockReason() }),
      });
      return {
        allowed: false,
        reason: 'CLOCK_REVIEW_REQUIRED',
        details: this.clockGuard.getBlockReason() ?? undefined,
      };
    }

    // 3. Flex Pass bypass check
    const activePass = await flexPassRepo.getActivePass(clockSnapshot.wallUtcMs);
    if (activePass) {
      return {
        allowed: true,
        mode: 'flex',
        isPendingReservation: false,
        remainingBudgetMs: Infinity,
        flexPassId: activePass.id,
      };
    }

    // 4. Standard daily allowance evaluation inside a transaction
    return this.db.withTransactionAsync(async () => {
      const window = await this.dailyWindowService.getOrCreateCurrentDailyWindow(clockSnapshot);

      // Check if 80-minute allowance has already been exhausted
      if (window.used_playback_ms >= DAILY_BUDGET_CAP_MS) {
        const attemptType = window.consumed_media_id === mediaId ? 'resume' : 'new_item';
        await blockedRepo.recordBlockedAttempt({
          media_item_id: mediaId,
          attempted_at_utc_ms: clockSnapshot.wallUtcMs,
          daily_window_id: window.id,
          attempt_type: attemptType,
          reason_code: 'DAILY_TIME_EXHAUSTED',
          details_json: JSON.stringify({ usedMs: window.used_playback_ms }),
        });
        return {
          allowed: false,
          reason: 'DAILY_TIME_EXHAUSTED',
          dailyWindowId: window.id,
          consumedMediaId: window.consumed_media_id,
        };
      }

      const remainingBudgetMs = Math.max(0, DAILY_BUDGET_CAP_MS - window.used_playback_ms);

      // Scenario A: No item has been consumed yet today
      if (window.consumed_media_id === null) {
        if (window.pending_media_id === null) {
          // Reserve the 30-second startup slot for this media item
          const expiresAt = clockSnapshot.wallUtcMs + PENDING_RESERVATION_DURATION_MS;
          await windowRepo.updateWindow(window.id, {
            pending_media_id: mediaId,
            pending_expires_at_utc_ms: expiresAt,
          });
          return {
            allowed: true,
            mode: 'standard',
            isPendingReservation: true,
            remainingBudgetMs,
            dailyWindowId: window.id,
            consumedMediaId: null,
          };
        }

        if (window.pending_media_id === mediaId) {
          return {
            allowed: true,
            mode: 'standard',
            isPendingReservation: true,
            remainingBudgetMs,
            dailyWindowId: window.id,
            consumedMediaId: null,
          };
        }

        // Another media item has a pending reservation
        await blockedRepo.recordBlockedAttempt({
          media_item_id: mediaId,
          attempted_at_utc_ms: clockSnapshot.wallUtcMs,
          daily_window_id: window.id,
          attempt_type: 'new_item',
          reason_code: 'DIFFERENT_ITEM_PENDING',
          details_json: JSON.stringify({ pendingMediaId: window.pending_media_id }),
        });
        return {
          allowed: false,
          reason: 'DIFFERENT_ITEM_PENDING',
          dailyWindowId: window.id,
          consumedMediaId: window.pending_media_id,
        };
      }

      // Scenario B: An item was already consumed today
      if (window.consumed_media_id === mediaId) {
        return {
          allowed: true,
          mode: 'standard',
          isPendingReservation: false,
          remainingBudgetMs,
          dailyWindowId: window.id,
          consumedMediaId: mediaId,
        };
      }

      // A different item has already consumed today's slot
      await blockedRepo.recordBlockedAttempt({
        media_item_id: mediaId,
        attempted_at_utc_ms: clockSnapshot.wallUtcMs,
        daily_window_id: window.id,
        attempt_type: 'new_item',
        reason_code: 'DIFFERENT_ITEM_ALREADY_CONSUMED',
        details_json: JSON.stringify({ consumedMediaId: window.consumed_media_id }),
      });
      return {
        allowed: false,
        reason: 'DIFFERENT_ITEM_ALREADY_CONSUMED',
        dailyWindowId: window.id,
        consumedMediaId: window.consumed_media_id,
      };
    });
  }

  /**
   * Clears the pending reservation if playback failed or user backed out before active playback.
   */
  async cancelPendingReservation(mediaId: string): Promise<void> {
    const windowRepo = new DailyWindowRepository(this.db);
    await this.db.withTransactionAsync(async () => {
      const window = await windowRepo.getLatestWindow();
      if (window && window.pending_media_id === mediaId) {
        await windowRepo.updateWindow(window.id, {
          pending_media_id: null,
          pending_expires_at_utc_ms: null,
        });
      }
    });
  }

  /**
   * Commits the daily item consumption and creates session/segment when the player confirms active playback.
   * Conforms to SRS Section 7.3 `onPlaybackBecameActive`.
   */
  async onPlaybackBecameActive(
    mediaId: string,
    mode: 'standard' | 'flex',
    clockSnapshot: ClockSnapshot
  ): Promise<{ sessionId: string; segmentId: string; remainingBudgetMs: number }> {
    const windowRepo = new DailyWindowRepository(this.db);
    const playbackRepo = new PlaybackRepository(this.db);
    const mediaRepo = new MediaRepository(this.db);

    return this.db.withTransactionAsync(async () => {
      let dailyWindowId: string | null = null;
      let remainingBudgetMs = Infinity;

      if (mode === 'standard') {
        const window = await windowRepo.getLatestWindow();
        if (!window) {
          throw new Error('No active daily window found on playback start');
        }
        dailyWindowId = window.id;

        if (window.consumed_media_id === null) {
          if (window.pending_media_id !== mediaId) {
            throw new Error(`Reservation mismatch: expected ${window.pending_media_id}, got ${mediaId}`);
          }
          // Commit the item allowance consumption
          await windowRepo.updateWindow(window.id, {
            consumed_media_id: mediaId,
            pending_media_id: null,
            pending_expires_at_utc_ms: null,
          });
        } else if (window.consumed_media_id !== mediaId) {
          throw new Error(`Consumed item mismatch: expected ${window.consumed_media_id}, got ${mediaId}`);
        }

        remainingBudgetMs = Math.max(0, DAILY_BUDGET_CAP_MS - window.used_playback_ms);
      }

      const media = await mediaRepo.getMediaItemById(mediaId);
      const initialPositionMs = media?.playback_position_ms ?? 0;

      // Create playback session
      const sessionId = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      await playbackRepo.createSession({
        id: sessionId,
        media_item_id: mediaId,
        daily_window_id: dailyWindowId,
        mode,
        started_at_utc_ms: clockSnapshot.wallUtcMs,
        ended_at_utc_ms: null,
        total_playback_ms: 0,
        last_position_ms: initialPositionMs,
        end_reason: null,
      });

      // Create initial playback segment
      const segmentId = `seg_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      await playbackRepo.createSegment({
        id: segmentId,
        session_id: sessionId,
        boot_count: clockSnapshot.bootCount,
        start_wall_utc_ms: clockSnapshot.wallUtcMs,
        end_wall_utc_ms: null,
        start_elapsed_realtime_ms: clockSnapshot.elapsedRealtimeMs,
        end_elapsed_realtime_ms: null,
        actual_playback_ms: 0,
        close_reason: null,
      });

      return {
        sessionId,
        segmentId,
        remainingBudgetMs,
      };
    });
  }
}

