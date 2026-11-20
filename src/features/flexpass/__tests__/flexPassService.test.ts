import { MockDatabase } from '../../../db/mockDatabase';
import { ClockSnapshot } from '../../../native/clock/types';
import { DailyWindowRepository } from '../../../repositories/dailyWindowRepository';
import { FlexPassRepository } from '../../../repositories/flexPassRepository';
import { SettingsRepository } from '../../../repositories/settingsRepository';
import { FlexPassService, FLEX_PASS_DURATION_MS } from '../flexPassService';

describe('FlexPassService — Monthly Entitlement & 24h Expiry', () => {
  let db: MockDatabase;
  let service: FlexPassService;
  let settingsRepo: SettingsRepository;
  let passRepo: FlexPassRepository;
  let windowRepo: DailyWindowRepository;

  const baseWallTime = Date.UTC(2026, 10, 19, 15, 0, 0); // 2026-11-19
  const baseClock: ClockSnapshot = {
    wallUtcMs: baseWallTime,
    elapsedRealtimeMs: 100_000,
    bootCount: 1,
    timeZoneId: 'America/New_York',
  };

  beforeEach(async () => {
    db = new MockDatabase();
    settingsRepo = new SettingsRepository(db);
    passRepo = new FlexPassRepository(db);
    windowRepo = new DailyWindowRepository(db);
    service = new FlexPassService(db);

    await settingsRepo.createSettings({
      resetMinuteOfDay: 0,
      timeZoneId: 'America/New_York',
    });

    // Create current active daily window
    await windowRepo.createWindow({
      id: 'win_today',
      window_start_utc_ms: baseWallTime - 3600_000,
      window_end_utc_ms: baseWallTime + 23 * 3600_000,
      local_date_key: '2026-11-19',
      time_zone_id: 'America/New_York',
      reset_minute_of_day: 0,
      consumed_media_id: 'movie_1',
      pending_media_id: null,
      pending_expires_at_utc_ms: null,
      used_playback_ms: 1200_000, // 20 min
      status: 'active',
      compliant_evaluated_at_utc_ms: null,
    });
  });

  it('AT-010: Activates pass with expiry exactly 86,400,000 ms after activation', async () => {
    const result = await service.activateFlexPass(baseClock);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.pass.month_key).toBe('2026-11');
      expect(result.pass.activated_at_utc_ms).toBe(baseWallTime);
      expect(result.pass.expires_at_utc_ms).toBe(baseWallTime + FLEX_PASS_DURATION_MS);
      expect(result.pass.status).toBe('active');
    }

    // Verify daily window was tagged as planned_exception without clearing consumed item
    const window = await windowRepo.getWindowById('win_today');
    expect(window?.status).toBe('planned_exception');
    expect(window?.consumed_media_id).toBe('movie_1'); // Pre-existing state preserved!
    expect(window?.used_playback_ms).toBe(1200_000);   // Counters preserved!
  });

  it('AT-014: Rejects second pass activation in the same calendar month', async () => {
    // First activation succeeds
    const first = await service.activateFlexPass(baseClock);
    expect(first.success).toBe(true);

    // Advance 2 hours, user tries to activate another pass
    const secondClock: ClockSnapshot = {
      ...baseClock,
      wallUtcMs: baseWallTime + 2 * 3600_000,
      elapsedRealtimeMs: 100_000 + 2 * 3600_000,
    };

    const second = await service.activateFlexPass(secondClock);
    expect(second.success).toBe(false);
    if (!second.success) {
      expect(second.errorCode).toBe('ACTIVE_PASS_EXISTS');
    }

    // Even after expiry within the same month, second pass is rejected
    const expiredClock: ClockSnapshot = {
      ...baseClock,
      wallUtcMs: baseWallTime + FLEX_PASS_DURATION_MS + 1000,
      elapsedRealtimeMs: 100_000 + FLEX_PASS_DURATION_MS + 1000,
    };

    await service.checkAndExpirePasses(expiredClock);

    const third = await service.activateFlexPass(expiredClock);
    expect(third.success).toBe(false);
    if (!third.success) {
      expect(third.errorCode).toBe('MONTH_ALREADY_USED');
    }
  });

  it('reports accurate status for month availability and remaining active time', async () => {
    const initialStatus = await service.getStatus(baseClock);
    expect(initialStatus.isAvailableThisMonth).toBe(true);
    expect(initialStatus.activePass).toBeNull();
    expect(initialStatus.remainingActiveMs).toBe(0);

    // Activate pass
    await service.activateFlexPass(baseClock);

    // Check status 1 hour in
    const oneHourLater: ClockSnapshot = {
      ...baseClock,
      wallUtcMs: baseWallTime + 3600_000,
      elapsedRealtimeMs: 100_000 + 3600_000,
    };

    const activeStatus = await service.getStatus(oneHourLater);
    expect(activeStatus.isAvailableThisMonth).toBe(false);
    expect(activeStatus.activePass).not.toBeNull();
    expect(activeStatus.remainingActiveMs).toBe(FLEX_PASS_DURATION_MS - 3600_000);
  });
});

