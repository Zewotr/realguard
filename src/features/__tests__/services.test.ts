import { MockDatabase } from '../../db/mockDatabase';
import { SettingsRepository } from '../../repositories/settingsRepository';
import { OnboardingService } from '../onboarding/onboardingService';
import {
  formatMinuteOfDay,
  formatMinuteOfDay12h,
  parseTimeStringToMinutes,
  SettingsService,
} from '../settings/settingsService';

describe('Feature Services', () => {
  let db: MockDatabase;
  let repo: SettingsRepository;

  beforeEach(() => {
    db = new MockDatabase();
    repo = new SettingsRepository(db);
  });

  describe('SettingsService & Time Formatting', () => {
    it('formats minutes of day correctly in 24h and 12h', () => {
      expect(formatMinuteOfDay(0)).toBe('00:00');
      expect(formatMinuteOfDay(90)).toBe('01:30');
      expect(formatMinuteOfDay(1439)).toBe('23:59');

      expect(formatMinuteOfDay12h(0)).toBe('12:00 AM');
      expect(formatMinuteOfDay12h(720)).toBe('12:00 PM');
      expect(formatMinuteOfDay12h(75)).toBe('1:15 AM');
      expect(formatMinuteOfDay12h(840)).toBe('2:00 PM');
    });

    it('parses time strings to minute of day', () => {
      expect(parseTimeStringToMinutes('00:00')).toBe(0);
      expect(parseTimeStringToMinutes('02:30')).toBe(150);
      expect(parseTimeStringToMinutes('23:45')).toBe(1425);
    });

    it('manages settings toggles and updates', async () => {
      await repo.createSettings({ timeZoneId: 'UTC', resetMinuteOfDay: 0 });
      const service = new SettingsService(repo);

      await service.setTheme('dark');
      await service.setNotificationsEnabled(true);
      await service.setAppLockEnabled(true);
      await service.requestResetTimeChange(300);

      const updated = await service.getSettings();
      expect(updated?.theme).toBe('dark');
      expect(updated?.notifications_enabled).toBe(1);
      expect(updated?.app_lock_enabled).toBe(1);
      expect(updated?.pending_reset_minute_of_day).toBe(300);
      expect(updated?.reset_minute_of_day).toBe(0); // remains 0 until next window
    });
  });

  describe('OnboardingService', () => {
    it('detects timezone and completes onboarding into SQLite', async () => {
      const service = new OnboardingService(repo);
      expect(await service.isOnboardingCompleted()).toBe(false);

      const zone = await service.detectDeviceTimeZone();
      expect(typeof zone).toBe('string');
      expect(zone.length).toBeGreaterThan(0);

      const settings = await service.completeOnboarding({
        resetMinuteOfDay: 0,
        timeZoneId: zone,
      });

      expect(settings.id).toBe(1);
      expect(settings.reset_minute_of_day).toBe(0);
      expect(settings.time_zone_id).toBe(zone);
      expect(await service.isOnboardingCompleted()).toBe(true);
    });

    it('is idempotent when completeOnboarding is called multiple times', async () => {
      const service = new OnboardingService(repo);
      await service.completeOnboarding({ resetMinuteOfDay: 0, timeZoneId: 'UTC' });
      // Calling it again should update instead of throwing UNIQUE constraint failure
      const updated = await service.completeOnboarding({ resetMinuteOfDay: 120, timeZoneId: 'America/New_York' });
      expect(updated.id).toBe(1);
      expect(updated.reset_minute_of_day).toBe(120);
      expect(updated.time_zone_id).toBe('America/New_York');
    });
  });
});

