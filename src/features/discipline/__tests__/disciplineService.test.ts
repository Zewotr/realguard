import { MockDatabase } from '../../../db/mockDatabase';
import { DailyWindowRepository } from '../../../repositories/dailyWindowRepository';
import { PointsLedgerRepository } from '../../../repositories/pointsLedgerRepository';
import { DisciplineService, DAILY_COMPLIANCE_XP } from '../disciplineService';

describe('DisciplineService — Idempotent XP, Streaks & Rank', () => {
  let db: MockDatabase;
  let service: DisciplineService;
  let windowRepo: DailyWindowRepository;
  let pointsRepo: PointsLedgerRepository;

  const baseWallTime = Date.UTC(2026, 10, 19, 15, 0, 0);

  beforeEach(async () => {
    db = new MockDatabase();
    windowRepo = new DailyWindowRepository(db);
    pointsRepo = new PointsLedgerRepository(db);
    service = new DisciplineService(db);
  });

  describe('Rank Calculation', () => {
    it('accurately maps total XP to rank tiers and thresholds', () => {
      // 0 XP -> Beginner
      const r0 = DisciplineService.calculateRank(0);
      expect(r0.rank).toBe('Beginner');
      expect(r0.nextThresholdXp).toBe(100);
      expect(r0.progressRatio).toBe(0);

      // 150 XP -> Focused
      const r150 = DisciplineService.calculateRank(150);
      expect(r150.rank).toBe('Focused');
      expect(r150.nextThresholdXp).toBe(250);
      expect(r150.progressRatio).toBeCloseTo(50 / 150);

      // 300 XP -> Disciplined
      const r300 = DisciplineService.calculateRank(300);
      expect(r300.rank).toBe('Disciplined');
      expect(r300.nextThresholdXp).toBe(500);

      // 700 XP -> Consistent
      const r700 = DisciplineService.calculateRank(700);
      expect(r700.rank).toBe('Consistent');
      expect(r700.nextThresholdXp).toBe(900);

      // 950 XP -> Master
      const r950 = DisciplineService.calculateRank(950);
      expect(r950.rank).toBe('Master');
      expect(r950.nextRankTitle).toBeNull();
      expect(r950.progressRatio).toBe(1.0);
    });
  });

  describe('Daily Window Compliance & Idempotent XP Award (AT-015)', () => {
    it('awards 10 XP once on closed compliant window', async () => {
      await windowRepo.createWindow({
        id: 'win_1',
        window_start_utc_ms: baseWallTime - 86_400_000,
        window_end_utc_ms: baseWallTime,
        local_date_key: '2026-11-18',
        time_zone_id: 'America/New_York',
        reset_minute_of_day: 0,
        consumed_media_id: 'movie_1',
        pending_media_id: null,
        pending_expires_at_utc_ms: null,
        used_playback_ms: 2400_000, // 40 min (< 80 min)
        status: 'closed',
        compliant_evaluated_at_utc_ms: null,
      });

      const result = await service.evaluateWindowCompliance('win_1');
      expect(result.compliant).toBe(true);
      expect(result.awardedXp).toBe(DAILY_COMPLIANCE_XP);

      const totalXp = await pointsRepo.getTotalXp();
      expect(totalXp).toBe(10);
    });

    it('AT-015: Idempotently ignores re-evaluation without duplicating XP', async () => {
      await windowRepo.createWindow({
        id: 'win_1',
        window_start_utc_ms: baseWallTime - 86_400_000,
        window_end_utc_ms: baseWallTime,
        local_date_key: '2026-11-18',
        time_zone_id: 'America/New_York',
        reset_minute_of_day: 0,
        consumed_media_id: 'movie_1',
        pending_media_id: null,
        pending_expires_at_utc_ms: null,
        used_playback_ms: 2400_000,
        status: 'closed',
        compliant_evaluated_at_utc_ms: null,
      });

      // First evaluation
      await service.evaluateWindowCompliance('win_1');

      // Second evaluation (simulating relaunch or restart recovery)
      const repeat = await service.evaluateWindowCompliance('win_1');
      expect(repeat.awardedXp).toBe(0);

      const totalXp = await pointsRepo.getTotalXp();
      expect(totalXp).toBe(10); // NOT duplicated to 20
    });

    it('awards streak milestone bonuses (3 days: +5 XP)', async () => {
      // Create 3 consecutive closed compliant windows
      for (let i = 1; i <= 3; i++) {
        const start = baseWallTime - (4 - i) * 86_400_000;
        await windowRepo.createWindow({
          id: `win_${i}`,
          window_start_utc_ms: start,
          window_end_utc_ms: start + 86_400_000,
          local_date_key: `2026-11-1${i}`,
          time_zone_id: 'America/New_York',
          reset_minute_of_day: 0,
          consumed_media_id: 'movie_1',
          pending_media_id: null,
          pending_expires_at_utc_ms: null,
          used_playback_ms: 2000_000,
          status: 'closed',
          compliant_evaluated_at_utc_ms: null,
        });
      }

      await service.evaluateWindowCompliance('win_1');
      await service.evaluateWindowCompliance('win_2');
      const day3Result = await service.evaluateWindowCompliance('win_3');

      // Day 3 awards 10 XP daily + 5 XP for 3-day milestone = 15 XP
      expect(day3Result.streak).toBe(3);
      expect(day3Result.awardedXp).toBe(15);

      const totalXp = await pointsRepo.getTotalXp();
      // Total: 10 (day 1) + 10 (day 2) + 15 (day 3) = 35 XP
      expect(totalXp).toBe(35);
    });

    it('planned exception window does not award daily XP and does not break existing streak', async () => {
      // Day 1 compliant
      await windowRepo.createWindow({
        id: 'win_1',
        window_start_utc_ms: baseWallTime - 2 * 86_400_000,
        window_end_utc_ms: baseWallTime - 86_400_000,
        local_date_key: '2026-11-17',
        time_zone_id: 'America/New_York',
        reset_minute_of_day: 0,
        consumed_media_id: 'movie_1',
        pending_media_id: null,
        pending_expires_at_utc_ms: null,
        used_playback_ms: 2000_000,
        status: 'closed',
        compliant_evaluated_at_utc_ms: null,
      });

      // Day 2 was Flex Pass (planned_exception)
      await windowRepo.createWindow({
        id: 'win_2',
        window_start_utc_ms: baseWallTime - 86_400_000,
        window_end_utc_ms: baseWallTime,
        local_date_key: '2026-11-18',
        time_zone_id: 'America/New_York',
        reset_minute_of_day: 0,
        consumed_media_id: null,
        pending_media_id: null,
        pending_expires_at_utc_ms: null,
        used_playback_ms: 0,
        status: 'planned_exception',
        compliant_evaluated_at_utc_ms: null,
      });

      // Day 3 compliant
      await windowRepo.createWindow({
        id: 'win_3',
        window_start_utc_ms: baseWallTime,
        window_end_utc_ms: baseWallTime + 86_400_000,
        local_date_key: '2026-11-19',
        time_zone_id: 'America/New_York',
        reset_minute_of_day: 0,
        consumed_media_id: 'movie_2',
        pending_media_id: null,
        pending_expires_at_utc_ms: null,
        used_playback_ms: 2000_000,
        status: 'closed',
        compliant_evaluated_at_utc_ms: null,
      });

      await service.evaluateWindowCompliance('win_1');
      const passEval = await service.evaluateWindowCompliance('win_2');
      expect(passEval.awardedXp).toBe(0);

      const day3Eval = await service.evaluateWindowCompliance('win_3');
      // Streak continues across planned exception: 2 compliant days in streak
      expect(day3Eval.streak).toBe(2);
      expect(day3Eval.awardedXp).toBe(10);
    });
  });
});

