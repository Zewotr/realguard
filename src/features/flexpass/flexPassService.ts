import { IDatabase } from '../../db/types';
import { ClockSnapshot } from '../../native/clock/types';
import { DailyWindowRepository } from '../../repositories/dailyWindowRepository';
import { FlexPassRepository } from '../../repositories/flexPassRepository';
import { SettingsRepository } from '../../repositories/settingsRepository';
import { FlexPass } from '../../repositories/types';
import { getLocalParts } from '../allowance/dailyWindowService';

export const FLEX_PASS_DURATION_MS = 86_400_000; // Exact 24 hours

export type FlexPassActivationResult =
  | { success: true; pass: FlexPass }
  | { success: false; errorCode: 'ACTIVE_PASS_EXISTS' | 'MONTH_ALREADY_USED' | 'SETTINGS_MISSING'; message: string };

export interface FlexPassStatus {
  isAvailableThisMonth: boolean;
  activePass: FlexPass | null;
  currentMonthPass: FlexPass | null;
  remainingActiveMs: number;
  monthKey: string;
}

export function formatLocalMonthKey(utcMs: number, timeZoneId: string): string {
  const parts = getLocalParts(utcMs, timeZoneId);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}`;
}

export class FlexPassService {
  private passRepo: FlexPassRepository;
  private settingsRepo: SettingsRepository;
  private windowRepo: DailyWindowRepository;

  constructor(private db: IDatabase) {
    this.passRepo = new FlexPassRepository(db);
    this.settingsRepo = new SettingsRepository(db);
    this.windowRepo = new DailyWindowRepository(db);
  }

  /**
   * Retrieves current status of the monthly Flex Pass entitlement.
   */
  async getStatus(clockSnapshot: ClockSnapshot): Promise<FlexPassStatus> {
    const settings = await this.settingsRepo.getSettings();
    const timeZoneId = settings?.time_zone_id || clockSnapshot.timeZoneId || 'UTC';
    const monthKey = formatLocalMonthKey(clockSnapshot.wallUtcMs, timeZoneId);

    const activePass = await this.passRepo.getActivePass(clockSnapshot.wallUtcMs);
    const currentMonthPass = await this.passRepo.getPassByMonthKey(monthKey);

    const isAvailableThisMonth = currentMonthPass === null && activePass === null;
    const remainingActiveMs = activePass
      ? Math.max(0, activePass.expires_at_utc_ms - clockSnapshot.wallUtcMs)
      : 0;

    return {
      isAvailableThisMonth,
      activePass,
      currentMonthPass,
      remainingActiveMs,
      monthKey,
    };
  }

  /**
   * Activates the monthly Flex Pass in an atomic SQLite transaction.
   * Conforms strictly to SRS Section 3.5 & 7.6:
   * - One activation per calendar month in the saved rule time zone.
   * - Exactly 24 hours duration.
   * - Does not alter standard daily window's consumed item or playback counters.
   * - Marks any overlapping standard daily window as 'planned_exception'.
   */
  async activateFlexPass(clockSnapshot: ClockSnapshot): Promise<FlexPassActivationResult> {
    return this.db.withTransactionAsync(async () => {
      const settings = await this.settingsRepo.getSettings();
      if (!settings) {
        return {
          success: false,
          errorCode: 'SETTINGS_MISSING',
          message: 'App settings not configured.',
        };
      }

      const zone = settings.time_zone_id;
      const nowUtc = clockSnapshot.wallUtcMs;
      const monthKey = formatLocalMonthKey(nowUtc, zone);

      // Check 1: No currently active pass may exist
      const existingActive = await this.passRepo.getActivePass(nowUtc);
      if (existingActive) {
        return {
          success: false,
          errorCode: 'ACTIVE_PASS_EXISTS',
          message: 'An active Flex Pass is already in progress.',
        };
      }

      // Check 2: No pass already activated in the current calendar month
      const existingMonthPass = await this.passRepo.getPassByMonthKey(monthKey);
      if (existingMonthPass) {
        return {
          success: false,
          errorCode: 'MONTH_ALREADY_USED',
          message: `The Flex Pass for ${monthKey} has already been used.`,
        };
      }

      const expiresAt = nowUtc + FLEX_PASS_DURATION_MS;
      const passId = `pass_${monthKey}_${nowUtc}`;

      const created = await this.passRepo.createPass({
        id: passId,
        month_key: monthKey,
        time_zone_id: zone,
        activated_at_utc_ms: nowUtc,
        expires_at_utc_ms: expiresAt,
        status: 'active',
      });

      // Mark the current daily window as a planned exception so it does not fail compliance or award daily XP
      const currentWindow = await this.windowRepo.getLatestWindow();
      if (currentWindow && currentWindow.status === 'active') {
        await this.windowRepo.updateWindow(currentWindow.id, {
          status: 'planned_exception',
        });
      }

      return {
        success: true,
        pass: created,
      };
    });
  }

  /**
   * Marks expired passes in the database.
   */
  async checkAndExpirePasses(clockSnapshot: ClockSnapshot): Promise<number> {
    const allPasses = await this.passRepo.getAllPasses();
    let expiredCount = 0;

    for (const pass of allPasses) {
      if (pass.status === 'active' && clockSnapshot.wallUtcMs >= pass.expires_at_utc_ms) {
        await this.passRepo.expirePass(pass.id);
        expiredCount++;
      }
    }

    return expiredCount;
  }
}

