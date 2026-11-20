import { MockDatabase } from '../../../db/mockDatabase';
import { ClockSnapshot } from '../../../native/clock/types';
import { DailyWindowRepository } from '../../../repositories/dailyWindowRepository';
import { MediaRepository } from '../../../repositories/mediaRepository';
import { PlaybackRepository } from '../../../repositories/playbackRepository';
import { SettingsRepository } from '../../../repositories/settingsRepository';
import { PolicyEngine } from '../../allowance/policyEngine';
import { PlaybackSessionService } from '../playbackSessionService';

describe('PlaybackSessionService — Monotonic Accounting & Crash Recovery', () => {
  let db: MockDatabase;
  let sessionService: PlaybackSessionService;
  let policyEngine: PolicyEngine;
  let mediaRepo: MediaRepository;
  let playbackRepo: PlaybackRepository;
  let windowRepo: DailyWindowRepository;

  const baseWallTime = Date.UTC(2026, 10, 19, 15, 0, 0);
  const baseClock: ClockSnapshot = {
    wallUtcMs: baseWallTime,
    elapsedRealtimeMs: 100_000,
    bootCount: 1,
    timeZoneId: 'America/New_York',
  };

  beforeEach(async () => {
    db = new MockDatabase();
    mediaRepo = new MediaRepository(db);
    playbackRepo = new PlaybackRepository(db);
    windowRepo = new DailyWindowRepository(db);
    sessionService = new PlaybackSessionService(db);

    const settingsRepo = new SettingsRepository(db);
    await settingsRepo.createSettings({
      resetMinuteOfDay: 0,
      timeZoneId: 'America/New_York',
    });

    policyEngine = new PolicyEngine(db);

    await mediaRepo.createMediaItem({
      id: 'movie_1',
      kind: 'movie',
      title: 'Movie 1',
      series_id: null,
      season_id: null,
      episode_number: null,
      folder_id: null,
      storage_key: 'media/movie_1.mp4',
      source_filename: 'movie_1.mp4',
      mime_type: 'video/mp4',
      file_extension: 'mp4',
      file_size_bytes: 1000,
      sha256: 'sha_m1',
      duration_ms: 7200_000,
      artwork_storage_key: null,
      playback_position_ms: 0,
      is_favorite: 0,
      import_status: 'ready',
      last_played_at_utc_ms: null,
      deleted_at_utc_ms: null,
    });
  });

  describe('Active Playback Monotonic Accounting', () => {
    it('accurately charges monotonic elapsed realtime deltas', async () => {
      await policyEngine.requestPlayback('movie_1', baseClock);
      const active = await policyEngine.onPlaybackBecameActive('movie_1', 'standard', baseClock);

      // Advance 10 seconds of active playback
      const progressClock: ClockSnapshot = {
        ...baseClock,
        wallUtcMs: baseWallTime + 10_000,
        elapsedRealtimeMs: 110_000, // +10,000 ms
      };

      const result = await sessionService.recordPlaybackProgress(
        active.sessionId,
        active.segmentId,
        progressClock,
        10_000
      );

      expect(result.deltaMs).toBe(10_000);
      expect(result.totalSessionMs).toBe(10_000);
      expect(result.totalDailyUsedMs).toBe(10_000);
      expect(result.remainingDailyBudgetMs).toBe(4_800_000 - 10_000);
      expect(result.isCapExhausted).toBe(false);

      // Verify DB media item position was updated
      const media = await mediaRepo.getMediaItemById('movie_1');
      expect(media?.playback_position_ms).toBe(10_000);
    });

    it('charges no time during pause (AT-016)', async () => {
      await policyEngine.requestPlayback('movie_1', baseClock);
      const active = await policyEngine.onPlaybackBecameActive('movie_1', 'standard', baseClock);

      // Play 10 seconds
      await sessionService.recordPlaybackProgress(
        active.sessionId,
        active.segmentId,
        {
          ...baseClock,
          wallUtcMs: baseWallTime + 10_000,
          elapsedRealtimeMs: 110_000,
        },
        10_000
      );

      // Pause player at 10s: close segment
      await sessionService.closeSegment(active.segmentId, 'pause', {
        ...baseClock,
        wallUtcMs: baseWallTime + 10_000,
        elapsedRealtimeMs: 110_000,
      });

      // User leaves app paused for 20 minutes (1,200,000 ms)
      const resumeClock: ClockSnapshot = {
        ...baseClock,
        wallUtcMs: baseWallTime + 10_000 + 1200_000,
        elapsedRealtimeMs: 110_000 + 1200_000,
      };

      // Resumes playback: starts new segment
      const newSegmentId = await sessionService.startNewSegment(active.sessionId, resumeClock);

      // Play 5 seconds on new segment
      const playClock: ClockSnapshot = {
        ...resumeClock,
        wallUtcMs: resumeClock.wallUtcMs + 5_000,
        elapsedRealtimeMs: resumeClock.elapsedRealtimeMs + 5_000,
      };

      const result = await sessionService.recordPlaybackProgress(
        active.sessionId,
        newSegmentId,
        playClock,
        15_000
      );

      // Total charged must be strictly 10s + 5s = 15s (zero charged during the 20-minute pause)
      expect(result.deltaMs).toBe(5_000);
      expect(result.totalSessionMs).toBe(15_000);
      expect(result.totalDailyUsedMs).toBe(15_000);
    });

    it('seeking forward/backward does not alter elapsed viewing time charged (AT-017)', async () => {
      await policyEngine.requestPlayback('movie_1', baseClock);
      const active = await policyEngine.onPlaybackBecameActive('movie_1', 'standard', baseClock);

      // User immediately seeks forward from 0 to 1,000,000 ms (16 minutes ahead in the video)
      // but only 2 seconds of real viewing time elapsed
      const seekClock: ClockSnapshot = {
        ...baseClock,
        wallUtcMs: baseWallTime + 2_000,
        elapsedRealtimeMs: 102_000,
      };

      const result = await sessionService.recordPlaybackProgress(
        active.sessionId,
        active.segmentId,
        seekClock,
        1_000_000 // media position jumped ahead
      );

      // Only the 2 seconds of real playback is charged to the allowance
      expect(result.deltaMs).toBe(2_000);
      expect(result.totalDailyUsedMs).toBe(2_000);

      const media = await mediaRepo.getMediaItemById('movie_1');
      expect(media?.playback_position_ms).toBe(1_000_000);
    });

    it('strictly clamps charged time to remaining budget and prevents exceeding 4,800,000 ms (SRS 7.4)', async () => {
      await policyEngine.requestPlayback('movie_1', baseClock);
      const active = await policyEngine.onPlaybackBecameActive('movie_1', 'standard', baseClock);

      // Pre-set window to 4,795,000 ms (only 5 seconds remaining)
      const window = (await windowRepo.getLatestWindow())!;
      await windowRepo.updateWindow(window.id, {
        used_playback_ms: 4_795_000,
      });

      // Monotonic clock reports a 15-second playback progress chunk
      const progressClock: ClockSnapshot = {
        ...baseClock,
        wallUtcMs: baseWallTime + 15_000,
        elapsedRealtimeMs: 115_000,
      };

      const result = await sessionService.recordPlaybackProgress(
        active.sessionId,
        active.segmentId,
        progressClock,
        15_000
      );

      // Clamped to exactly 5,000 ms remaining! Total never exceeds 4,800,000 ms
      expect(result.deltaMs).toBe(5_000);
      expect(result.totalDailyUsedMs).toBe(4_800_000);
      expect(result.remainingDailyBudgetMs).toBe(0);
      expect(result.isCapExhausted).toBe(true);
    });
  });

  describe('Crash Recovery (SRS Section 7.7 & 9.3)', () => {
    it('recovers unclosed sessions after app termination/reboot without corrupting state', async () => {
      await policyEngine.requestPlayback('movie_1', baseClock);
      const active = await policyEngine.onPlaybackBecameActive('movie_1', 'standard', baseClock);

      // Verify session is active
      const activeSession = await playbackRepo.getActiveSession();
      expect(activeSession?.id).toBe(active.sessionId);

      // App crashes or reboots. Next launch executes recoverOrphanedSessions:
      const relaunchClock: ClockSnapshot = {
        wallUtcMs: baseWallTime + 60_000,
        elapsedRealtimeMs: 5_000, // monotonic reset after reboot
        bootCount: 2, // boot count incremented
        timeZoneId: 'America/New_York',
      };

      const recoveredCount = await sessionService.recoverOrphanedSessions(relaunchClock);
      expect(recoveredCount).toBe(1);

      // Verify session and segment are now cleanly closed with crash_recovery
      const sessionAfter = await playbackRepo.getSessionById(active.sessionId);
      expect(sessionAfter?.ended_at_utc_ms).toBe(relaunchClock.wallUtcMs);
      expect(sessionAfter?.end_reason).toBe('crash_recovery');

      const segmentAfter = await playbackRepo.getSegmentById(active.segmentId);
      expect(segmentAfter?.end_wall_utc_ms).toBe(relaunchClock.wallUtcMs);
      expect(segmentAfter?.close_reason).toBe('crash_recovery');
    });
  });
});
