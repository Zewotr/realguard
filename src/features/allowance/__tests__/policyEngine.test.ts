import { MockDatabase } from '../../../db/mockDatabase';
import { ClockSnapshot } from '../../../native/clock/types';
import { BlockedAttemptsRepository } from '../../../repositories/blockedAttemptsRepository';
import { DailyWindowRepository } from '../../../repositories/dailyWindowRepository';
import { FlexPassRepository } from '../../../repositories/flexPassRepository';
import { MediaRepository } from '../../../repositories/mediaRepository';
import { SettingsRepository } from '../../../repositories/settingsRepository';
import { ClockIntegrityGuard } from '../clockIntegrityGuard';
import { PolicyEngine } from '../policyEngine';

describe('PolicyEngine — Playback Eligibility & Allowance Rules', () => {
  let db: MockDatabase;
  let policyEngine: PolicyEngine;
  let mediaRepo: MediaRepository;
  let blockedRepo: BlockedAttemptsRepository;
  let flexPassRepo: FlexPassRepository;
  let windowRepo: DailyWindowRepository;
  let clockGuard: ClockIntegrityGuard;

  const baseWallTime = Date.UTC(2026, 10, 19, 15, 0, 0); // 10:00 AM EST
  const defaultSnapshot: ClockSnapshot = {
    wallUtcMs: baseWallTime,
    elapsedRealtimeMs: 100_000,
    bootCount: 1,
    timeZoneId: 'America/New_York',
  };

  beforeEach(async () => {
    db = new MockDatabase();
    mediaRepo = new MediaRepository(db);
    blockedRepo = new BlockedAttemptsRepository(db);
    flexPassRepo = new FlexPassRepository(db);
    windowRepo = new DailyWindowRepository(db);
    clockGuard = new ClockIntegrityGuard(db);

    const settingsRepo = new SettingsRepository(db);
    await settingsRepo.createSettings({
      resetMinuteOfDay: 0,
      timeZoneId: 'America/New_York',
    });

    policyEngine = new PolicyEngine(db, clockGuard);

    // Create 2 test media items (Movie A and Episode B)
    await mediaRepo.createMediaItem({
      id: 'movie_a',
      kind: 'movie',
      title: 'Movie A',
      series_id: null,
      season_id: null,
      episode_number: null,
      folder_id: null,
      storage_key: 'media/movie_a.mp4',
      source_filename: 'Movie.A.2024.mp4',
      mime_type: 'video/mp4',
      file_extension: 'mp4',
      file_size_bytes: 1_000_000,
      sha256: 'sha256_movie_a',
      duration_ms: 7200_000,
      artwork_storage_key: null,
      playback_position_ms: 0,
      is_favorite: 0,
      import_status: 'ready',
      last_played_at_utc_ms: null,
      deleted_at_utc_ms: null,
    });

    await mediaRepo.createMediaItem({
      id: 'episode_b',
      kind: 'episode',
      title: 'Episode B',
      series_id: null,
      season_id: null,
      episode_number: 1,
      folder_id: null,
      storage_key: 'media/episode_b.mp4',
      source_filename: 'Series.S01E01.mp4',
      mime_type: 'video/mp4',
      file_extension: 'mp4',
      file_size_bytes: 500_000,
      sha256: 'sha256_episode_b',
      duration_ms: 2400_000,
      artwork_storage_key: null,
      playback_position_ms: 0,
      is_favorite: 0,
      import_status: 'ready',
      last_played_at_utc_ms: null,
      deleted_at_utc_ms: null,
    });
  });

  describe('AT-001: 30-Second Pending Reservation & Item Consumption', () => {
    it('creates a 30-second pending reservation when requesting playback', async () => {
      const decision = await policyEngine.requestPlayback('movie_a', defaultSnapshot);

      expect(decision.allowed).toBe(true);
      if (decision.allowed) {
        expect(decision.mode).toBe('standard');
        expect(decision.isPendingReservation).toBe(true);
        expect(decision.remainingBudgetMs).toBe(4_800_000);
      }

      // Check DB window state: pending_media_id is set, consumed_media_id is STILL null
      const window = await windowRepo.getLatestWindow();
      expect(window?.pending_media_id).toBe('movie_a');
      expect(window?.consumed_media_id).toBeNull();
      expect(window?.pending_expires_at_utc_ms).toBe(baseWallTime + 30_000);
    });

    it('cancels pending reservation without consuming the daily item if playback is aborted', async () => {
      await policyEngine.requestPlayback('movie_a', defaultSnapshot);
      await policyEngine.cancelPendingReservation('movie_a');

      const window = await windowRepo.getLatestWindow();
      expect(window?.pending_media_id).toBeNull();
      expect(window?.consumed_media_id).toBeNull();

      // Now Episode B can be requested cleanly
      const decisionB = await policyEngine.requestPlayback('episode_b', defaultSnapshot);
      expect(decisionB.allowed).toBe(true);
      if (decisionB.allowed) {
        expect(decisionB.isPendingReservation).toBe(true);
      }
    });

    it('blocks another media item while a first item has an active pending reservation', async () => {
      await policyEngine.requestPlayback('movie_a', defaultSnapshot);

      // Attempt to start Episode B while Movie A is pending
      const decisionB = await policyEngine.requestPlayback('episode_b', defaultSnapshot);
      expect(decisionB.allowed).toBe(false);
      if (!decisionB.allowed) {
        expect(decisionB.reason).toBe('DIFFERENT_ITEM_PENDING');
      }

      const blockedList = await blockedRepo.getBlockedAttempts();
      expect(blockedList.length).toBe(1);
      expect(blockedList[0].media_item_id).toBe('episode_b');
      expect(blockedList[0].reason_code).toBe('DIFFERENT_ITEM_PENDING');
    });

    it('consumes item allowance only when onPlaybackBecameActive is confirmed', async () => {
      await policyEngine.requestPlayback('movie_a', defaultSnapshot);

      const activeResult = await policyEngine.onPlaybackBecameActive(
        'movie_a',
        'standard',
        defaultSnapshot
      );

      expect(activeResult.sessionId).toBeDefined();
      expect(activeResult.segmentId).toBeDefined();
      expect(activeResult.remainingBudgetMs).toBe(4_800_000);

      const window = await windowRepo.getLatestWindow();
      expect(window?.consumed_media_id).toBe('movie_a');
      expect(window?.pending_media_id).toBeNull();
    });
  });

  describe('AT-002, AT-003, AT-004: One-Item Rule & Resume', () => {
    beforeEach(async () => {
      // Movie A has actively started
      await policyEngine.requestPlayback('movie_a', defaultSnapshot);
      await policyEngine.onPlaybackBecameActive('movie_a', 'standard', defaultSnapshot);
    });

    it('AT-002: Blocks Episode B after Movie A has started and logs blocked attempt', async () => {
      const decision = await policyEngine.requestPlayback('episode_b', {
        ...defaultSnapshot,
        wallUtcMs: baseWallTime + 60_000,
      });

      expect(decision.allowed).toBe(false);
      if (!decision.allowed) {
        expect(decision.reason).toBe('DIFFERENT_ITEM_ALREADY_CONSUMED');
        expect(decision.consumedMediaId).toBe('movie_a');
      }

      const blockedAttempts = await blockedRepo.getBlockedAttempts();
      expect(blockedAttempts.length).toBe(1);
      expect(blockedAttempts[0].media_item_id).toBe('episode_b');
      expect(blockedAttempts[0].reason_code).toBe('DIFFERENT_ITEM_ALREADY_CONSUMED');
    });

    it('AT-003: Allows resuming Movie A any number of times while budget remains', async () => {
      const resumeDecision = await policyEngine.requestPlayback('movie_a', {
        ...defaultSnapshot,
        wallUtcMs: baseWallTime + 120_000,
      });

      expect(resumeDecision.allowed).toBe(true);
      if (resumeDecision.allowed) {
        expect(resumeDecision.isPendingReservation).toBe(false);
        expect(resumeDecision.mode).toBe('standard');
      }
    });

    it('AT-004: Blocks different item even when Movie A is paused with remaining minutes', async () => {
      // Simulate 20 minutes used on Movie A
      const window = (await windowRepo.getLatestWindow())!;
      await windowRepo.updateWindow(window.id, {
        used_playback_ms: 1200_000, // 20 min
      });

      const attemptB = await policyEngine.requestPlayback('episode_b', {
        ...defaultSnapshot,
        wallUtcMs: baseWallTime + 1800_000,
        elapsedRealtimeMs: defaultSnapshot.elapsedRealtimeMs + 1800_000,
      });

      expect(attemptB.allowed).toBe(false);
      if (!attemptB.allowed) {
        expect(attemptB.reason).toBe('DIFFERENT_ITEM_ALREADY_CONSUMED');
      }
    });

    it('AT-006: Finished 35-min video leaves item slot consumed; second item is blocked', async () => {
      const window = (await windowRepo.getLatestWindow())!;
      await windowRepo.updateWindow(window.id, {
        used_playback_ms: 2100_000, // 35 min used
      });

      const attemptB = await policyEngine.requestPlayback('episode_b', {
        ...defaultSnapshot,
        wallUtcMs: baseWallTime + 2200_000,
        elapsedRealtimeMs: defaultSnapshot.elapsedRealtimeMs + 2200_000,
      });

      expect(attemptB.allowed).toBe(false);
      if (!attemptB.allowed) {
        expect(attemptB.reason).toBe('DIFFERENT_ITEM_ALREADY_CONSUMED');
      }
    });
  });

  describe('AT-005: 80-Minute Cap Enforcement', () => {
    it('blocks playback when 4,800,000 ms allowance is exhausted', async () => {
      await policyEngine.requestPlayback('movie_a', defaultSnapshot);
      await policyEngine.onPlaybackBecameActive('movie_a', 'standard', defaultSnapshot);

      const window = (await windowRepo.getLatestWindow())!;
      await windowRepo.updateWindow(window.id, {
        used_playback_ms: 4_800_000, // Exactly 80 minutes
      });

      // Both Movie A and any other item are blocked
      const resumeA = await policyEngine.requestPlayback('movie_a', defaultSnapshot);
      expect(resumeA.allowed).toBe(false);
      if (!resumeA.allowed) {
        expect(resumeA.reason).toBe('DAILY_TIME_EXHAUSTED');
      }

      const startB = await policyEngine.requestPlayback('episode_b', defaultSnapshot);
      expect(startB.allowed).toBe(false);
      if (!startB.allowed) {
        expect(startB.reason).toBe('DAILY_TIME_EXHAUSTED');
      }
    });
  });

  describe('AT-011: Monthly Flex Pass Bypass', () => {
    it('bypasses both 80-minute and one-item restrictions during active Flex Pass', async () => {
      // Activate Flex Pass for November 2026
      await flexPassRepo.createPass({
        id: 'pass_2026_11',
        month_key: '2026-11',
        time_zone_id: 'America/New_York',
        activated_at_utc_ms: baseWallTime,
        expires_at_utc_ms: baseWallTime + 86_400_000, // 24 hours
        status: 'active',
      });

      // User can play Movie A
      const decisionA = await policyEngine.requestPlayback('movie_a', defaultSnapshot);
      expect(decisionA.allowed).toBe(true);
      if (decisionA.allowed) {
        expect(decisionA.mode).toBe('flex');
        expect(decisionA.remainingBudgetMs).toBe(Infinity);
      }

      // User can also play Episode B during the Flex Pass!
      const decisionB = await policyEngine.requestPlayback('episode_b', defaultSnapshot);
      expect(decisionB.allowed).toBe(true);
      if (decisionB.allowed) {
        expect(decisionB.mode).toBe('flex');
      }
    });
  });

  describe('AT-020: Clock Integrity Tampering Detection', () => {
    it('blocks playback when clock integrity anomaly is detected', async () => {
      // Simulate clock tampering by setting manual block
      await clockGuard.setManualBlock('Wall clock jumped forward by 500s', defaultSnapshot);

      const decision = await policyEngine.requestPlayback('movie_a', defaultSnapshot);
      expect(decision.allowed).toBe(false);
      if (!decision.allowed) {
        expect(decision.reason).toBe('CLOCK_REVIEW_REQUIRED');
      }

      const blockedAttempts = await blockedRepo.getBlockedAttempts();
      expect(blockedAttempts.length).toBe(1);
      expect(blockedAttempts[0].reason_code).toBe('CLOCK_REVIEW_REQUIRED');
    });

    it('allows playback after user reviews and resolves clock anomaly', async () => {
      await clockGuard.setManualBlock('Wall clock jumped forward', defaultSnapshot);
      expect((await policyEngine.requestPlayback('movie_a', defaultSnapshot)).allowed).toBe(false);

      // User resolves clock review
      clockGuard.resolveClockReview();

      const decision = await policyEngine.requestPlayback('movie_a', defaultSnapshot);
      expect(decision.allowed).toBe(true);
    });
  });
});
