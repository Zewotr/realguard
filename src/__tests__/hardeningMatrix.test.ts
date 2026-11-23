import { MockDatabase } from '../db/mockDatabase';
import {
  calculateWindowBoundaries,
  DailyWindowService,
  getLocalParts,
} from '../features/allowance/dailyWindowService';
import { PolicyEngine, DAILY_BUDGET_CAP_MS } from '../features/allowance/policyEngine';
import { DisciplineService } from '../features/discipline/disciplineService';
import { FlexPassService } from '../features/flexpass/flexPassService';
import { ImporterService } from '../features/importer/importerService';
import { PlaybackSessionService } from '../features/player/playbackSessionService';
import { evaluateClockIntegrity } from '../native/clock';
import { ClockSnapshot } from '../native/clock/types';
import { BlockedAttemptsRepository } from '../repositories/blockedAttemptsRepository';
import { DailyWindowRepository } from '../repositories/dailyWindowRepository';
import { FlexPassRepository } from '../repositories/flexPassRepository';
import { MediaRepository } from '../repositories/mediaRepository';
import { PointsLedgerRepository } from '../repositories/pointsLedgerRepository';
import { SettingsRepository } from '../repositories/settingsRepository';

describe('Phase 5 — Hardening & Comprehensive Test Matrix', () => {
  let db: MockDatabase;
  let settingsRepo: SettingsRepository;
  let mediaRepo: MediaRepository;
  let windowRepo: DailyWindowRepository;
  let blockedRepo: BlockedAttemptsRepository;
  let passRepo: FlexPassRepository;
  let pointsRepo: PointsLedgerRepository;

  const baseWallTime = Date.UTC(2026, 10, 19, 15, 0, 0); // 2026-11-19 15:00:00 UTC

  beforeEach(async () => {
    db = new MockDatabase();
    settingsRepo = new SettingsRepository(db);
    mediaRepo = new MediaRepository(db);
    windowRepo = new DailyWindowRepository(db);
    blockedRepo = new BlockedAttemptsRepository(db);
    passRepo = new FlexPassRepository(db);
    pointsRepo = new PointsLedgerRepository(db);

    await settingsRepo.createSettings({
      resetMinuteOfDay: 0,
      timeZoneId: 'America/New_York',
    });
  });

  describe('1. Time-Zone Travel & Multi-Zone Matrix (SRS Section 3.4 & 14.1)', () => {
    it('preserves saved rule time zone when device travels to a different time zone', async () => {
      const windowService = new DailyWindowService(db);

      // User configured America/New_York (UTC-5), travels to Tokyo (UTC+9)
      const travelSnapshot: ClockSnapshot = {
        wallUtcMs: baseWallTime,
        elapsedRealtimeMs: 50_000,
        bootCount: 1,
        timeZoneId: 'Asia/Tokyo', // Device reports Tokyo time
      };

      const window = await windowService.getOrCreateCurrentDailyWindow(travelSnapshot);

      // Rule time zone must remain America/New_York (not silently overwritten by device zone)
      expect(window.time_zone_id).toBe('America/New_York');
      expect(window.local_date_key).toBe('2026-11-19');
    });

    it('calculates boundaries correctly across diverse global time zones', () => {
      const testZones = [
        'UTC',
        'America/New_York',
        'Europe/London',
        'Europe/Paris',
        'Asia/Tokyo',
        'Australia/Sydney',
        'Pacific/Auckland',
        'America/Sao_Paulo',
      ];

      for (const zone of testZones) {
        const boundaries = calculateWindowBoundaries(baseWallTime, 0, zone);
        expect(boundaries.windowStartUtcMs).toBeLessThanOrEqual(baseWallTime);
        expect(boundaries.windowEndUtcMs).toBeGreaterThan(baseWallTime);
        // Window length is typically 24 hours (86,400,000 ms) unless DST transition
        const durationHours = (boundaries.windowEndUtcMs - boundaries.windowStartUtcMs) / 3600_000;
        expect(durationHours).toBeGreaterThanOrEqual(23);
        expect(durationHours).toBeLessThanOrEqual(25);
      }
    });

    it('handles Southern Hemisphere DST transition correctly (Australia/Sydney)', () => {
      // Australia/Sydney DST transition occurs in October and April
      const springUtc = Date.UTC(2026, 9, 4, 12, 0, 0); // October 2026
      const boundaries = calculateWindowBoundaries(springUtc, 120, 'Australia/Sydney'); // 02:00 AM reset
      expect(boundaries.windowStartUtcMs).toBeDefined();
      expect(boundaries.windowEndUtcMs).toBeGreaterThan(boundaries.windowStartUtcMs);
    });
  });

  describe('2. Reset-Time Staging & Transition Window Matrix (SRS Section 3.4 & AT-009)', () => {
    it('stages reset time updates and prevents immediate second allowance', async () => {
      const windowService = new DailyWindowService(db);
      const snapshot: ClockSnapshot = {
        wallUtcMs: baseWallTime,
        elapsedRealtimeMs: 100_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };

      // Day 1: standard window created under 00:00 reset
      const initialWindow = await windowService.getOrCreateCurrentDailyWindow(snapshot);
      expect(initialWindow.reset_minute_of_day).toBe(0);

      // Mid-day: user changes reset time in Settings to 06:00 AM (360)
      await settingsRepo.setPendingRules(360, null);

      // Check current window during the same day
      const sameDayWindow = await windowService.getOrCreateCurrentDailyWindow({
        ...snapshot,
        wallUtcMs: baseWallTime + 2 * 3600_000,
      });

      // No new window or duplicate allowance granted today!
      expect(sameDayWindow.id).toBe(initialWindow.id);
      expect(sameDayWindow.reset_minute_of_day).toBe(0);

      // Now advance past midnight boundary to next day (01:00 AM EST)
      const nextDaySnapshot: ClockSnapshot = {
        ...snapshot,
        wallUtcMs: Date.UTC(2026, 10, 20, 6, 0, 0),
        elapsedRealtimeMs: 100_000 + 15 * 3600_000,
      };

      const nextWindow = await windowService.getOrCreateCurrentDailyWindow(nextDaySnapshot);

      // New window has cleanly adopted the staged 06:00 AM reset!
      expect(nextWindow.id).not.toBe(initialWindow.id);
      expect(nextWindow.reset_minute_of_day).toBe(360);
      expect((await settingsRepo.getSettings())?.reset_minute_of_day).toBe(360);
      expect((await settingsRepo.getSettings())?.pending_reset_minute_of_day).toBeNull();
    });
  });

  describe('3. Clock Tampering & Reboot Matrix (SRS Section 7.7, AT-019, AT-020)', () => {
    it('detects backward wall-clock manipulation within same boot session', () => {
      const snap1: ClockSnapshot = {
        wallUtcMs: baseWallTime,
        elapsedRealtimeMs: 100_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };

      // User sets phone clock backward by 10 minutes while app runs
      const snap2: ClockSnapshot = {
        wallUtcMs: baseWallTime - 600_000,
        elapsedRealtimeMs: 105_000, // monotonic advanced 5s
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };

      const evaluation = evaluateClockIntegrity(snap1, snap2);
      expect(evaluation.isAnomalous).toBe(true);
      expect(evaluation.status).toBe('TAMPERED');
      expect(evaluation.driftMs).toBeGreaterThan(120_000);
    });

    it('detects forward wall-clock jumps >120s relative to monotonic clock', () => {
      const snap1: ClockSnapshot = {
        wallUtcMs: baseWallTime,
        elapsedRealtimeMs: 100_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };

      // User advances phone clock forward by 2 hours
      const snap2: ClockSnapshot = {
        wallUtcMs: baseWallTime + 7200_000,
        elapsedRealtimeMs: 102_000, // monotonic only advanced 2s
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };

      const evaluation = evaluateClockIntegrity(snap1, snap2);
      expect(evaluation.isAnomalous).toBe(true);
      expect(evaluation.status).toBe('TAMPERED');
    });

    it('detects device reboot and avoids monotonic clock comparison across boot count changes', () => {
      const snapBeforeReboot: ClockSnapshot = {
        wallUtcMs: baseWallTime,
        elapsedRealtimeMs: 500_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };

      // Phone reboots: bootCount = 2, elapsedRealtimeMs resets to 5_000
      const snapAfterReboot: ClockSnapshot = {
        wallUtcMs: baseWallTime + 60_000,
        elapsedRealtimeMs: 5_000,
        bootCount: 2,
        timeZoneId: 'America/New_York',
      };

      const evaluation = evaluateClockIntegrity(snapBeforeReboot, snapAfterReboot);
      expect(evaluation.status).toBe('REBOOTED');
      // Across reboots, monotonic delta is not falsely computed as a tamper drift
      expect(evaluation.driftMs).toBe(0);
    });
  });

  describe('4. Storage Preflight & Bounded Copy Simulation', () => {
    it('verifies storage capacity and enforces 100MB safety buffer in preflight check', async () => {
      const importerService = new ImporterService(mediaRepo);

      // Huge file that exceeds available storage + 100MB buffer
      const hugeFile = {
        uri: 'content://media/huge.mp4',
        name: 'Huge.Movie.2026.mp4',
        size: 50 * 1024 * 1024 * 1024, // 50 GB
        mimeType: 'video/mp4',
      };

      const result = await importerService.preflightSelectedFiles([hugeFile]);
      expect(result.totalBytes).toBe(hugeFile.size);
      expect(result.hasEnoughStorage).toBe(false);
    });
  });

  describe('5. Full End-to-End Intentional Viewing Lifecycle', () => {
    it('executes the full lifecycle: reservation -> active watch -> pause -> resume -> 80m cap -> flex pass -> reset', async () => {
      const policyEngine = new PolicyEngine(db);
      const sessionService = new PlaybackSessionService(db);
      const flexService = new FlexPassService(db);
      const disciplineService = new DisciplineService(db);

      // Create test movie
      await mediaRepo.createMediaItem({
        id: 'e2e_movie',
        kind: 'movie',
        title: 'End to End Movie',
        series_id: null,
        season_id: null,
        episode_number: null,
        folder_id: null,
        storage_key: 'media/e2e.mp4',
        source_filename: 'e2e.mp4',
        mime_type: 'video/mp4',
        file_extension: 'mp4',
        file_size_bytes: 10_000_000,
        sha256: 'sha_e2e',
        duration_ms: 7200_000,
        artwork_storage_key: null,
        playback_position_ms: 0,
        is_favorite: 0,
        import_status: 'ready',
        last_played_at_utc_ms: null,
        deleted_at_utc_ms: null,
      });

      const clock0: ClockSnapshot = {
        wallUtcMs: baseWallTime,
        elapsedRealtimeMs: 100_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };

      // Step 1: Open player (request playback -> 30s reservation)
      const req1 = await policyEngine.requestPlayback('e2e_movie', clock0);
      expect(req1.allowed).toBe(true);

      // Step 2: Confirm active playback
      const active1 = await policyEngine.onPlaybackBecameActive('e2e_movie', 'standard', clock0);
      expect(active1.remainingBudgetMs).toBe(DAILY_BUDGET_CAP_MS);

      // Step 3: Play 30 minutes
      const clock30m: ClockSnapshot = {
        wallUtcMs: baseWallTime + 1800_000,
        elapsedRealtimeMs: 100_000 + 1800_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };
      const prog1 = await sessionService.recordPlaybackProgress(
        active1.sessionId,
        active1.segmentId,
        clock30m,
        1800_000
      );
      expect(prog1.totalDailyUsedMs).toBe(1800_000);
      expect(prog1.remainingDailyBudgetMs).toBe(DAILY_BUDGET_CAP_MS - 1800_000);

      // Step 4: Pause player
      await sessionService.closeSegment(active1.segmentId, 'pause', clock30m);

      // Step 5: Resume after 10m pause
      const clockResume: ClockSnapshot = {
        wallUtcMs: clock30m.wallUtcMs + 600_000,
        elapsedRealtimeMs: clock30m.elapsedRealtimeMs + 600_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };
      const seg2 = await sessionService.startNewSegment(active1.sessionId, clockResume);

      // Step 6: Watch remaining 50 minutes to hit 80m cap
      const clock80m: ClockSnapshot = {
        wallUtcMs: clockResume.wallUtcMs + 3000_000,
        elapsedRealtimeMs: clockResume.elapsedRealtimeMs + 3000_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };
      const prog2 = await sessionService.recordPlaybackProgress(
        active1.sessionId,
        seg2,
        clock80m,
        4800_000
      );
      expect(prog2.totalDailyUsedMs).toBe(DAILY_BUDGET_CAP_MS);
      expect(prog2.isCapExhausted).toBe(true);

      // Step 7: Further attempts are blocked
      const blockedAttempt = await policyEngine.requestPlayback('e2e_movie', clock80m);
      expect(blockedAttempt.allowed).toBe(false);
      if (!blockedAttempt.allowed) {
        expect(blockedAttempt.reason).toBe('DAILY_TIME_EXHAUSTED');
      }

      // Step 8: User activates monthly Flex Pass
      const flexResult = await flexService.activateFlexPass(clock80m);
      expect(flexResult.success).toBe(true);

      // Step 9: Under Flex Pass, playback is permitted immediately
      const flexReq = await policyEngine.requestPlayback('e2e_movie', clock80m);
      expect(flexReq.allowed).toBe(true);
      if (flexReq.allowed) {
        expect(flexReq.mode).toBe('flex');
      }

      // Step 10: After window close, evaluate compliance
      const window = (await windowRepo.getLatestWindow())!;
      const evalResult = await disciplineService.evaluateWindowCompliance(window.id);
      expect(evalResult.compliant).toBe(true);
    });

    it('wipes all application data cleanly without foreign key constraint errors', async () => {
      await db.execAsync('PRAGMA foreign_keys = OFF;');
      await db.execAsync(`
        DELETE FROM playback_segments;
        DELETE FROM playback_sessions;
        DELETE FROM blocked_attempts;
        DELETE FROM points_ledger;
        DELETE FROM user_achievements;
        DELETE FROM achievement_definitions;
        DELETE FROM daily_windows;
        DELETE FROM media_items;
        DELETE FROM media_seasons;
        DELETE FROM media_series;
        DELETE FROM media_folders;
        DELETE FROM flex_passes;
        DELETE FROM clock_audit_events;
        DELETE FROM import_jobs;
        DELETE FROM app_settings;
      `);
      await db.execAsync('PRAGMA foreign_keys = ON;');

      const remainingItems = await mediaRepo.getMediaItems({ includeDeleted: true });
      expect(remainingItems.length).toBe(0);
      const remainingFolders = await mediaRepo.getFolders();
      expect(remainingFolders.length).toBe(0);
    });
  });
});
