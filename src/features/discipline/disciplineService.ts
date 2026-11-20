import { IDatabase } from '../../db/types';
import { DailyWindowRepository } from '../../repositories/dailyWindowRepository';
import { PointsLedgerRepository } from '../../repositories/pointsLedgerRepository';
import { DailyWindow, PointsLedgerEntry } from '../../repositories/types';
import { DAILY_BUDGET_CAP_MS } from '../allowance/policyEngine';

export type RankTier = 'Beginner' | 'Focused' | 'Disciplined' | 'Consistent' | 'Master';

export interface RankInfo {
  rank: RankTier;
  currentXp: number;
  minXp: number;
  nextThresholdXp: number;
  nextRankTitle: string | null;
  progressRatio: number;
  description: string;
}

export interface DisciplineSummary {
  rankInfo: RankInfo;
  currentStreakDays: number;
  totalCompliantDays: number;
  recentXpEvents: PointsLedgerEntry[];
}

export const DAILY_COMPLIANCE_XP = 10;
export const STREAK_MILESTONES: Record<number, number> = {
  3: 5,   // 3-day streak: +5 XP
  7: 15,  // 7-day streak: +15 XP
  30: 50, // 30-day streak: +50 XP
};

export class DisciplineService {
  private pointsRepo: PointsLedgerRepository;
  private windowRepo: DailyWindowRepository;

  constructor(private db: IDatabase) {
    this.pointsRepo = new PointsLedgerRepository(db);
    this.windowRepo = new DailyWindowRepository(db);
  }

  /**
   * Pure rank threshold calculator conforming to SRS Section 3.6.
   */
  static calculateRank(totalXp: number): RankInfo {
    const xp = Math.max(0, totalXp);

    if (xp < 100) {
      return {
        rank: 'Beginner',
        currentXp: xp,
        minXp: 0,
        nextThresholdXp: 100,
        nextRankTitle: 'Focused',
        progressRatio: Math.min(1.0, xp / 100),
        description: 'Taking the first conscious steps toward intentional media consumption.',
      };
    }

    if (xp < 250) {
      return {
        rank: 'Focused',
        currentXp: xp,
        minXp: 100,
        nextThresholdXp: 250,
        nextRankTitle: 'Disciplined',
        progressRatio: Math.min(1.0, (xp - 100) / 150),
        description: 'Building intentional media habits with calm, reliable boundaries.',
      };
    }

    if (xp < 500) {
      return {
        rank: 'Disciplined',
        currentXp: xp,
        minXp: 250,
        nextThresholdXp: 500,
        nextRankTitle: 'Consistent',
        progressRatio: Math.min(1.0, (xp - 250) / 250),
        description: 'Practicing steady consistency and respecting daily limits.',
      };
    }

    if (xp < 900) {
      return {
        rank: 'Consistent',
        currentXp: xp,
        minXp: 500,
        nextThresholdXp: 900,
        nextRankTitle: 'Master',
        progressRatio: Math.min(1.0, (xp - 500) / 400),
        description: 'Demonstrating mastery over media impulses day after day.',
      };
    }

    return {
      rank: 'Master',
      currentXp: xp,
      minXp: 900,
      nextThresholdXp: 900,
      nextRankTitle: null,
      progressRatio: 1.0,
      description: 'Highest level of intentional viewing habit and digital mastery.',
    };
  }

  /**
   * Calculates the current consecutive compliant streak across closed windows.
   * Conforms to SRS Section 3.6:
   * - Planned exceptions (Flex Pass) produce no daily XP, but do NOT break an existing streak.
   * - Clock review or non-compliant windows reset the streak.
   */
  async calculateCurrentStreak(upToWindowStartUtcMs?: number): Promise<number> {
    const closedWindows = await this.windowRepo.getClosedWindows(100);
    let streak = 0;

    for (const win of closedWindows) {
      if (upToWindowStartUtcMs !== undefined && win.window_start_utc_ms > upToWindowStartUtcMs) {
        continue;
      }

      if (win.status === 'planned_exception') {
        // Planned exception continues streak without incrementing
        continue;
      }

      const isCompliant =
        win.status === 'closed' &&
        win.used_playback_ms <= DAILY_BUDGET_CAP_MS;

      if (isCompliant) {
        streak++;
      } else {
        // Broken streak
        break;
      }
    }

    return streak;
  }

  /**
   * Evaluates compliance and idempotently awards XP when a standard daily window closes.
   * Conforms to SRS Section 3.6 & 7.5.
   */
  async evaluateWindowCompliance(windowId: string, nowUtcMs: number = Date.now()): Promise<{
    compliant: boolean;
    awardedXp: number;
    streak: number;
  }> {
    return this.db.withTransactionAsync(async () => {
      const window = await this.windowRepo.getWindowById(windowId);
      if (!window) {
        throw new Error(`Window not found: ${windowId}`);
      }

      // If already evaluated or a planned exception, do not award daily XP
      if (window.status === 'planned_exception') {
        return { compliant: true, awardedXp: 0, streak: await this.calculateCurrentStreak(window.window_start_utc_ms) };
      }

      if (window.status === 'clock_review') {
        return { compliant: false, awardedXp: 0, streak: 0 };
      }

      const isCompliant = window.used_playback_ms <= DAILY_BUDGET_CAP_MS;
      let totalAwarded = 0;

      if (isCompliant) {
        // 1. Award 10 XP for compliant window (idempotent unique event_key)
        const dailyEventKey = `daily_compliant_${window.id}`;
        const newlyInserted = await this.pointsRepo.recordPointsEvent({
          event_key: dailyEventKey,
          event_type: 'daily_compliance',
          points_delta: DAILY_COMPLIANCE_XP,
          source_window_id: window.id,
          metadata_json: JSON.stringify({ localDateKey: window.local_date_key }),
        });

        if (newlyInserted) {
          totalAwarded += DAILY_COMPLIANCE_XP;
        }

        // 2. Calculate streak and evaluate milestone bonuses
        const streak = await this.calculateCurrentStreak(window.window_start_utc_ms);
        for (const [thresholdStr, bonusXp] of Object.entries(STREAK_MILESTONES)) {
          const threshold = Number(thresholdStr);
          if (streak === threshold) {
            const milestoneKey = `streak_milestone_${threshold}_${window.id}`;
            const milestoneInserted = await this.pointsRepo.recordPointsEvent({
              event_key: milestoneKey,
              event_type: `streak_milestone_${threshold}`,
              points_delta: bonusXp,
              source_window_id: window.id,
              metadata_json: JSON.stringify({ streakDays: threshold }),
            });
            if (milestoneInserted) {
              totalAwarded += bonusXp;
            }
          }
        }

        // Mark window evaluated
        await this.windowRepo.updateWindow(window.id, {
          compliant_evaluated_at_utc_ms: nowUtcMs,
        });

        return { compliant: true, awardedXp: totalAwarded, streak };
      }

      // Non-compliant
      await this.windowRepo.updateWindow(window.id, {
        compliant_evaluated_at_utc_ms: nowUtcMs,
      });

      return { compliant: false, awardedXp: 0, streak: 0 };
    });
  }

  /**
   * Retrieves full discipline summary for Rank & Stats screens.
   */
  async getDisciplineSummary(): Promise<DisciplineSummary> {
    const totalXp = await this.pointsRepo.getTotalXp();
    const rankInfo = DisciplineService.calculateRank(totalXp);
    const currentStreakDays = await this.calculateCurrentStreak();

    const closedWindows = await this.windowRepo.getClosedWindows(100);
    const totalCompliantDays = closedWindows.filter(
      (w) => w.status === 'closed' && w.used_playback_ms <= DAILY_BUDGET_CAP_MS
    ).length;

    const recentXpEvents = await this.pointsRepo.getPointsHistory(10);

    return {
      rankInfo,
      currentStreakDays,
      totalCompliantDays,
      recentXpEvents,
    };
  }
}
