import { IDatabase } from '../db/types';
import { AppSettings } from './types';

export interface CreateSettingsInput {
  resetMinuteOfDay?: number;
  timeZoneId: string;
  theme?: 'system' | 'light' | 'dark';
  notificationsEnabled?: boolean;
  appLockEnabled?: boolean;
}

export class SettingsRepository {
  constructor(private db: IDatabase) {}

  async getSettings(): Promise<AppSettings | null> {
    const row = await this.db.getFirstAsync<AppSettings>(
      'SELECT * FROM app_settings WHERE id = 1;'
    );
    return row;
  }

  async isOnboardingCompleted(): Promise<boolean> {
    const settings = await this.getSettings();
    return settings !== null;
  }

  async createSettings(input: CreateSettingsInput): Promise<AppSettings> {
    const now = Date.now();
    const resetMinute = input.resetMinuteOfDay ?? 0;
    const theme = input.theme ?? 'system';
    const notifs = input.notificationsEnabled ? 1 : 0;
    const lock = input.appLockEnabled ? 1 : 0;

    await this.db.runAsync(
      `INSERT INTO app_settings (
        id, reset_minute_of_day, time_zone_id, pending_reset_minute_of_day,
        pending_time_zone_id, theme, notifications_enabled, app_lock_enabled,
        rules_version, created_at_utc_ms, updated_at_utc_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        reset_minute_of_day = excluded.reset_minute_of_day,
        time_zone_id = excluded.time_zone_id,
        theme = excluded.theme,
        notifications_enabled = excluded.notifications_enabled,
        app_lock_enabled = excluded.app_lock_enabled,
        updated_at_utc_ms = excluded.updated_at_utc_ms;`,
      1,
      resetMinute,
      input.timeZoneId,
      null,
      null,
      theme,
      notifs,
      lock,
      1,
      now,
      now
    );

    const saved = await this.getSettings();
    if (!saved) {
      throw new Error('Failed to retrieve newly created settings');
    }
    return saved;
  }

  async updateSettings(updates: Partial<Omit<AppSettings, 'id' | 'created_at_utc_ms'>>): Promise<AppSettings> {
    const current = await this.getSettings();
    if (!current) {
      throw new Error('Cannot update settings: settings do not exist yet');
    }

    const now = Date.now();
    const updated: AppSettings = {
      ...current,
      ...updates,
      updated_at_utc_ms: now,
    };

    await this.db.runAsync(
      `UPDATE app_settings SET
        reset_minute_of_day = ?,
        time_zone_id = ?,
        pending_reset_minute_of_day = ?,
        pending_time_zone_id = ?,
        theme = ?,
        notifications_enabled = ?,
        app_lock_enabled = ?,
        rules_version = ?,
        updated_at_utc_ms = ?
      WHERE id = 1;`,
      updated.reset_minute_of_day,
      updated.time_zone_id,
      updated.pending_reset_minute_of_day,
      updated.pending_time_zone_id,
      updated.theme,
      updated.notifications_enabled,
      updated.app_lock_enabled,
      updated.rules_version,
      now
    );

    return updated;
  }

  async setPendingRules(pendingResetMinute: number | null, pendingTimeZone: string | null): Promise<void> {
    await this.updateSettings({
      pending_reset_minute_of_day: pendingResetMinute,
      pending_time_zone_id: pendingTimeZone,
    });
  }

  async applyPendingRules(): Promise<void> {
    const current = await this.getSettings();
    if (!current) return;

    if (current.pending_reset_minute_of_day !== null || current.pending_time_zone_id !== null) {
      await this.updateSettings({
        reset_minute_of_day: current.pending_reset_minute_of_day ?? current.reset_minute_of_day,
        time_zone_id: current.pending_time_zone_id ?? current.time_zone_id,
        pending_reset_minute_of_day: null,
        pending_time_zone_id: null,
      });
    }
  }
}
