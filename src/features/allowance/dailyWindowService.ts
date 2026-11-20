import { IDatabase } from '../../db/types';
import { ClockSnapshot } from '../../native/clock/types';
import { DailyWindowRepository } from '../../repositories/dailyWindowRepository';
import { SettingsRepository } from '../../repositories/settingsRepository';
import { DailyWindow } from '../../repositories/types';

export interface WindowBoundaries {
  windowStartUtcMs: number;
  windowEndUtcMs: number;
  localDateKey: string;
}

export interface LocalTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/**
 * Extracts local date/time parts for a given UTC epoch ms in a specified IANA time zone.
 */
export function getLocalParts(utcMs: number, timeZoneId: string): LocalTimeParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZoneId,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(new Date(utcMs));
  const mapping: Record<string, string> = {};
  for (const p of parts) {
    mapping[p.type] = p.value;
  }

  let hour = parseInt(mapping.hour || '0', 10);
  if (hour === 24) hour = 0;

  return {
    year: parseInt(mapping.year || '1970', 10),
    month: parseInt(mapping.month || '1', 10),
    day: parseInt(mapping.day || '1', 10),
    hour,
    minute: parseInt(mapping.minute || '0', 10),
    second: parseInt(mapping.second || '0', 10),
  };
}

/**
 * Converts a target local year/month/day/hour/minute in a specified IANA time zone to UTC epoch ms.
 * Follows SRS Section 3.4 & 7.2:
 * - If the local instant falls in a DST spring-forward gap (does not exist), uses the first valid instant after the gap.
 * - If the local instant falls in a DST fall-back overlap (occurs twice), uses the first occurrence.
 */
export function resolveLocalToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZoneId: string
): number {
  // Initial estimate assuming UTC
  let guess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let prevDiff: number | null = null;

  for (let i = 0; i < 6; i++) {
    const actual = getLocalParts(guess, timeZoneId);
    const targetMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
    const actualMs = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second, 0);
    const diff = actualMs - targetMs;

    if (diff === 0) {
      return guess;
    }

    // Gap detection: oscillating across spring-forward gap
    if (prevDiff !== null && Math.abs(diff) === Math.abs(prevDiff) && diff !== prevDiff) {
      // Pick the forward side (first valid local instant after gap)
      return Math.max(guess, guess - diff);
    }

    prevDiff = diff;
    guess -= diff;
  }

  return guess;
}

/**
 * Pure function: Calculates standard fixed daily window boundaries according to SRS Section 3.4 & 7.2.
 */
export function calculateWindowBoundaries(
  nowUtcMs: number,
  resetMinuteOfDay: number,
  timeZoneId: string
): WindowBoundaries {
  const localNow = getLocalParts(nowUtcMs, timeZoneId);
  const currentMinuteOfDay = localNow.hour * 60 + localNow.minute;
  const resetHour = Math.floor(resetMinuteOfDay / 60);
  const resetMin = resetMinuteOfDay % 60;

  let startYear = localNow.year;
  let startMonth = localNow.month;
  let startDay = localNow.day;

  if (currentMinuteOfDay < resetMinuteOfDay) {
    // Current time is before today's reset time -> window started on the previous calendar day
    const prevDate = new Date(Date.UTC(localNow.year, localNow.month - 1, localNow.day - 1));
    startYear = prevDate.getUTCFullYear();
    startMonth = prevDate.getUTCMonth() + 1;
    startDay = prevDate.getUTCDate();
  }

  // The local date key represents the calendar date of the window start
  const pad = (n: number) => n.toString().padStart(2, '0');
  const localDateKey = `${startYear}-${pad(startMonth)}-${pad(startDay)}`;

  // Calculate window start UTC
  const windowStartUtcMs = resolveLocalToUtc(startYear, startMonth, startDay, resetHour, resetMin, timeZoneId);

  // Window end is the reset time on the following calendar day
  const nextDate = new Date(Date.UTC(startYear, startMonth - 1, startDay + 1));
  const endYear = nextDate.getUTCFullYear();
  const endMonth = nextDate.getUTCMonth() + 1;
  const endDay = nextDate.getUTCDate();
  const windowEndUtcMs = resolveLocalToUtc(endYear, endMonth, endDay, resetHour, resetMin, timeZoneId);

  return {
    windowStartUtcMs,
    windowEndUtcMs,
    localDateKey,
  };
}

export class DailyWindowService {
  constructor(private db: IDatabase) {}

  /**
   * Evaluates or creates the current daily window within a transaction.
   * Handles lazy evaluation at boundaries and staged settings transitions.
   */
  async getOrCreateCurrentDailyWindow(clockSnapshot: ClockSnapshot): Promise<DailyWindow> {
    return this.db.withTransactionAsync(async () => {
      const settingsRepo = new SettingsRepository(this.db);
      const windowRepo = new DailyWindowRepository(this.db);

      let settings = await settingsRepo.getSettings();
      if (!settings) {
        throw new Error('App settings not initialized');
      }

      const now = clockSnapshot.wallUtcMs;
      const latestWindow = await windowRepo.getLatestWindow();

      if (latestWindow) {
        // Check if the current time is still within the latest window
        if (now >= latestWindow.window_start_utc_ms && now < latestWindow.window_end_utc_ms) {
          // If a pending 30-second reservation has expired, clear it
          if (
            latestWindow.pending_media_id !== null &&
            latestWindow.pending_expires_at_utc_ms !== null &&
            now >= latestWindow.pending_expires_at_utc_ms
          ) {
            await windowRepo.updateWindow(latestWindow.id, {
              pending_media_id: null,
              pending_expires_at_utc_ms: null,
            });
            return {
              ...latestWindow,
              pending_media_id: null,
              pending_expires_at_utc_ms: null,
            };
          }
          return latestWindow;
        }

        // The window boundary has been reached or passed! Close the old window.
        if (latestWindow.status === 'active') {
          await windowRepo.updateWindow(latestWindow.id, {
            status: 'closed',
          });
        }

        // Apply staged reset time or time zone changes at this boundary (SRS Section 3.4 & 7.5)
        if (
          settings.pending_reset_minute_of_day !== null ||
          settings.pending_time_zone_id !== null
        ) {
          await settingsRepo.applyPendingRules();
          settings = (await settingsRepo.getSettings())!;
        }
      }

      // Compute boundaries for the new daily window using active settings
      const boundaries = calculateWindowBoundaries(
        now,
        settings.reset_minute_of_day,
        settings.time_zone_id
      );

      // Check if a window with this start time already exists
      const existing = await windowRepo.getWindowForTimestamp(now);
      if (existing) {
        return existing;
      }

      const newWindowId = `win_${boundaries.localDateKey}_${Date.now()}`;
      return windowRepo.createWindow({
        id: newWindowId,
        window_start_utc_ms: boundaries.windowStartUtcMs,
        window_end_utc_ms: boundaries.windowEndUtcMs,
        local_date_key: boundaries.localDateKey,
        time_zone_id: settings.time_zone_id,
        reset_minute_of_day: settings.reset_minute_of_day,
        consumed_media_id: null,
        pending_media_id: null,
        pending_expires_at_utc_ms: null,
        used_playback_ms: 0,
        status: 'active',
        compliant_evaluated_at_utc_ms: null,
      });
    });
  }
}
