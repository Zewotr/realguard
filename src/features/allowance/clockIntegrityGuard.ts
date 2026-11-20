import { IDatabase } from '../../db/types';
import { evaluateClockIntegrity, MAX_CLOCK_DRIFT_TOLERANCE_MS } from '../../native/clock';
import { ClockSnapshot } from '../../native/clock/types';
import { ClockAuditRepository } from '../../repositories/clockAuditRepository';

export class ClockIntegrityGuard {
  private lastSnapshot: ClockSnapshot | null = null;
  private blockedState: boolean = false;
  private blockReason: string | null = null;

  constructor(private db: IDatabase) {}

  isBlocked(): boolean {
    return this.blockedState;
  }

  getBlockReason(): string | null {
    return this.blockReason;
  }

  async checkClock(current: ClockSnapshot): Promise<{ valid: boolean; reason?: string }> {
    const auditRepo = new ClockAuditRepository(this.db);

    if (this.lastSnapshot) {
      const evaluation = evaluateClockIntegrity(this.lastSnapshot, current);

      if (evaluation.isAnomalous) {
        this.blockedState = true;
        this.blockReason = evaluation.reason ?? null;

        await auditRepo.recordClockAuditEvent({
          event_at_utc_ms: current.wallUtcMs,
          boot_count: current.bootCount,
          wall_utc_ms: current.wallUtcMs,
          elapsed_realtime_ms: current.elapsedRealtimeMs,
          event_type: evaluation.status,
          delta_ms: evaluation.driftMs,
          details_json: JSON.stringify({
            reason: evaluation.reason,
            wallDeltaMs: evaluation.wallDeltaMs,
            elapsedDeltaMs: evaluation.elapsedDeltaMs,
          }),
        });

        return { valid: false, reason: evaluation.reason };
      }
    }

    this.lastSnapshot = current;
    return { valid: true };
  }

  async setManualBlock(reason: string, snapshot: ClockSnapshot): Promise<void> {
    this.blockedState = true;
    this.blockReason = reason;

    const auditRepo = new ClockAuditRepository(this.db);
    await auditRepo.recordClockAuditEvent({
      event_at_utc_ms: snapshot.wallUtcMs,
      boot_count: snapshot.bootCount,
      wall_utc_ms: snapshot.wallUtcMs,
      elapsed_realtime_ms: snapshot.elapsedRealtimeMs,
      event_type: 'TAMPERED',
      delta_ms: null,
      details_json: JSON.stringify({ reason }),
    });
  }

  resolveClockReview(): void {
    this.blockedState = false;
    this.blockReason = null;
  }
}
