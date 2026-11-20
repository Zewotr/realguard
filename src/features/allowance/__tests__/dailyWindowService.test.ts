import { MockDatabase } from '../../../db/mockDatabase';
import { ClockSnapshot } from '../../../native/clock/types';
import { SettingsRepository } from '../../../repositories/settingsRepository';
import {
  calculateWindowBoundaries,
  DailyWindowService,
  getLocalParts,
  resolveLocalToUtc,
} from '../dailyWindowService';

describe('DailyWindowService & Boundary Calculation', () => {
  let db: MockDatabase;
  let service: DailyWindowService;
  let settingsRepo: SettingsRepository;

  beforeEach(async () => {
    db = new MockDatabase();
    service = new DailyWindowService(db);
    settingsRepo = new SettingsRepository(db);

    await settingsRepo.createSettings({
      resetMinuteOfDay: 0, // 00:00 midnight
      timeZoneId: 'America/New_York',
    });
  });

  describe('Pure Boundary Calculations', () => {
    it('calculates standard 00:00 reset boundaries accurately in America/New_York', () => {
      // 2026-11-19 15:30:00 UTC is 10:30:00 AM EST (standard time, UTC-5)
      const nowUtc = Date.UTC(2026, 10, 19, 15, 30, 0);
      const boundaries = calculateWindowBoundaries(nowUtc, 0, 'America/New_York');

      expect(boundaries.localDateKey).toBe('2026-11-19');
      // Window start: 2026-11-19 00:00:00 EST = 2026-11-19 05:00:00 UTC
      expect(new Date(boundaries.windowStartUtcMs).toISOString()).toBe('2026-11-19T05:00:00.000Z');
      // Window end: 2026-11-20 00:00:00 EST = 2026-11-20 05:00:00 UTC
      expect(new Date(boundaries.windowEndUtcMs).toISOString()).toBe('2026-11-20T05:00:00.000Z');
    });

    it('handles non-midnight custom reset time (04:00 AM)', () => {
      // At 02:30 AM local time (before 04:00 AM reset), the active window started yesterday at 04:00 AM
      // 2026-11-19 07:30:00 UTC = 2026-11-19 02:30:00 EST
      const nowUtc = Date.UTC(2026, 10, 19, 7, 30, 0);
      const boundaries = calculateWindowBoundaries(nowUtc, 240, 'America/New_York'); // 240 = 04:00 AM

      expect(boundaries.localDateKey).toBe('2026-11-18');
      // Window start: 2026-11-18 04:00:00 EST = 2026-11-18 09:00:00 UTC
      expect(new Date(boundaries.windowStartUtcMs).toISOString()).toBe('2026-11-18T09:00:00.000Z');
      // Window end: 2026-11-19 04:00:00 EST = 2026-11-19 09:00:00 UTC
      expect(new Date(boundaries.windowEndUtcMs).toISOString()).toBe('2026-11-19T09:00:00.000Z');
    });

    it('handles non-midnight custom reset time after reset (06:00 AM with 04:00 AM reset)', () => {
      // 2026-11-19 11:00:00 UTC = 2026-11-19 06:00:00 EST
      const nowUtc = Date.UTC(2026, 10, 19, 11, 0, 0);
      const boundaries = calculateWindowBoundaries(nowUtc, 240, 'America/New_York');

      expect(boundaries.localDateKey).toBe('2026-11-19');
      // Window start: 2026-11-19 04:00:00 EST = 2026-11-19 09:00:00 UTC
      expect(new Date(boundaries.windowStartUtcMs).toISOString()).toBe('2026-11-19T09:00:00.000Z');
      // Window end: 2026-11-20 04:00:00 EST = 2026-11-20 09:00:00 UTC
      expect(new Date(boundaries.windowEndUtcMs).toISOString()).toBe('2026-11-20T09:00:00.000Z');
    });

    it('handles DST spring-forward gap by picking the first valid local instant after gap (SRS 3.4)', () => {
      // 2026-03-08 in America/New_York: 2:00 AM -> 3:00 AM gap
      // If configured reset was 2:30 AM (which does not exist), resolves to 3:00 AM EDT
      const gapResolved = resolveLocalToUtc(2026, 3, 8, 2, 30, 'America/New_York');
      const parts = getLocalParts(gapResolved, 'America/New_York');
      expect(parts.hour).toBe(3);
    });

    it('handles DST fall-back overlap by picking the first occurrence (SRS 3.4)', () => {
      // 2026-11-01 in America/New_York: 2:00 AM -> 1:00 AM overlap
      // 1:30 AM occurs twice: first at 05:30:00 UTC (EDT), second at 06:30:00 UTC (EST)
      const overlapResolved = resolveLocalToUtc(2026, 11, 1, 1, 30, 'America/New_York');
      expect(new Date(overlapResolved).toISOString()).toBe('2026-11-01T05:30:00.000Z');
    });
  });

  describe('DailyWindowService Lifecycle & Staging', () => {
    it('creates an initial active daily window with zero used ms', async () => {
      const nowUtc = Date.UTC(2026, 10, 19, 15, 0, 0);
      const snapshot: ClockSnapshot = {
        wallUtcMs: nowUtc,
        elapsedRealtimeMs: 100_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };

      const window = await service.getOrCreateCurrentDailyWindow(snapshot);
      expect(window.status).toBe('active');
      expect(window.used_playback_ms).toBe(0);
      expect(window.consumed_media_id).toBeNull();
      expect(window.local_date_key).toBe('2026-11-19');
    });

    it('returns the same active window while within boundary', async () => {
      const nowUtc = Date.UTC(2026, 10, 19, 15, 0, 0);
      const snapshot: ClockSnapshot = {
        wallUtcMs: nowUtc,
        elapsedRealtimeMs: 100_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };

      const window1 = await service.getOrCreateCurrentDailyWindow(snapshot);
      const window2 = await service.getOrCreateCurrentDailyWindow({
        ...snapshot,
        wallUtcMs: nowUtc + 3600_000, // 1 hour later
      });

      expect(window2.id).toBe(window1.id);
    });

    it('closes expired window and creates new window when crossing boundary (AT-007, AT-008)', async () => {
      const day1Utc = Date.UTC(2026, 10, 19, 15, 0, 0);
      const snapshotDay1: ClockSnapshot = {
        wallUtcMs: day1Utc,
        elapsedRealtimeMs: 100_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };

      const windowDay1 = await service.getOrCreateCurrentDailyWindow(snapshotDay1);

      // Advance time past the midnight reset boundary (2026-11-20 06:00:00 UTC = 01:00 AM EST)
      const day2Utc = Date.UTC(2026, 10, 20, 6, 0, 0);
      const snapshotDay2: ClockSnapshot = {
        wallUtcMs: day2Utc,
        elapsedRealtimeMs: 200_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };

      const windowDay2 = await service.getOrCreateCurrentDailyWindow(snapshotDay2);

      expect(windowDay2.id).not.toBe(windowDay1.id);
      expect(windowDay2.local_date_key).toBe('2026-11-20');
      expect(windowDay2.used_playback_ms).toBe(0);
      expect(windowDay2.consumed_media_id).toBeNull();
    });

    it('stages reset time changes and applies them only at the next boundary (AT-009, SRS 3.4)', async () => {
      const day1Utc = Date.UTC(2026, 10, 19, 15, 0, 0);
      const snapshotDay1: ClockSnapshot = {
        wallUtcMs: day1Utc,
        elapsedRealtimeMs: 100_000,
        bootCount: 1,
        timeZoneId: 'America/New_York',
      };

      // Create window under 00:00 reset
      const windowDay1 = await service.getOrCreateCurrentDailyWindow(snapshotDay1);
      expect(windowDay1.reset_minute_of_day).toBe(0);

      // User changes reset time in Settings to 04:00 AM (240)
      await settingsRepo.setPendingRules(240, null);

      // Next check in the same day still retains original 00:00 schedule
      const windowSameDay = await service.getOrCreateCurrentDailyWindow({
        ...snapshotDay1,
        wallUtcMs: day1Utc + 1000,
      });
      expect(windowSameDay.id).toBe(windowDay1.id);
      expect(windowSameDay.reset_minute_of_day).toBe(0);

      // Cross boundary into day 2
      const day2Utc = Date.UTC(2026, 10, 20, 6, 0, 0);
      const windowDay2 = await service.getOrCreateCurrentDailyWindow({
        ...snapshotDay1,
        wallUtcMs: day2Utc,
      });

      // Staged 04:00 AM reset rule is now applied to the new window!
      expect(windowDay2.reset_minute_of_day).toBe(240);
      const currentSettings = await settingsRepo.getSettings();
      expect(currentSettings?.reset_minute_of_day).toBe(240);
      expect(currentSettings?.pending_reset_minute_of_day).toBeNull();
    });
  });
});

