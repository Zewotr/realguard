import { SettingsRepository } from '../../repositories/settingsRepository';
import { AppSettings } from '../../repositories/types';

export function formatMinuteOfDay(minute: number): string {
  const normalized = Math.max(0, Math.min(1439, Math.floor(minute)));
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${pad(hours)}:${pad(mins)}`;
}

export function formatMinuteOfDay12h(minute: number): string {
  const normalized = Math.max(0, Math.min(1439, Math.floor(minute)));
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${displayHours}:${pad(mins)} ${ampm}`;
}

export function parseTimeStringToMinutes(timeStr: string): number {
  const parts = timeStr.trim().split(':');
  if (parts.length < 2) return 0;
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  return Math.max(0, Math.min(1439, h * 60 + m));
}

export class SettingsService {
  constructor(private repo: SettingsRepository) {}

  async getSettings(): Promise<AppSettings | null> {
    return this.repo.getSettings();
  }

  async requestResetTimeChange(newMinuteOfDay: number): Promise<void> {
    await this.repo.setPendingRules(newMinuteOfDay, null);
  }

  async setTheme(theme: 'system' | 'light' | 'dark'): Promise<AppSettings> {
    return this.repo.updateSettings({ theme });
  }

  async setNotificationsEnabled(enabled: boolean): Promise<AppSettings> {
    return this.repo.updateSettings({ notifications_enabled: enabled ? 1 : 0 });
  }

  async setAppLockEnabled(enabled: boolean): Promise<AppSettings> {
    return this.repo.updateSettings({ app_lock_enabled: enabled ? 1 : 0 });
  }
}

