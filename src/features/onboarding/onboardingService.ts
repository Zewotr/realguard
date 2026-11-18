import { fetchClockSnapshot } from '../../native/clock';
import { SettingsRepository } from '../../repositories/settingsRepository';
import { AppSettings } from '../../repositories/types';

export interface CompleteOnboardingInput {
  resetMinuteOfDay: number;
  timeZoneId: string;
}

export class OnboardingService {
  constructor(private repo: SettingsRepository) {}

  async detectDeviceTimeZone(): Promise<string> {
    try {
      const snapshot = fetchClockSnapshot();
      if (snapshot.timeZoneId && snapshot.timeZoneId.trim().length > 0) {
        return snapshot.timeZoneId;
      }
    } catch {
      // Fall back to JavaScript runtime timezone
    }

    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }

  async isOnboardingCompleted(): Promise<boolean> {
    return this.repo.isOnboardingCompleted();
  }

  async completeOnboarding(input: CompleteOnboardingInput): Promise<AppSettings> {
    const existing = await this.repo.getSettings();
    if (existing) {
      return this.repo.updateSettings({
        reset_minute_of_day: input.resetMinuteOfDay,
        time_zone_id: input.timeZoneId,
      });
    }

    return this.repo.createSettings({
      resetMinuteOfDay: input.resetMinuteOfDay,
      timeZoneId: input.timeZoneId,
      theme: 'system',
      notificationsEnabled: false,
      appLockEnabled: false,
    });
  }
}
