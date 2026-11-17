import { getNativeClockSnapshot } from 'modules/reelguard-clock';
import { ClockSnapshot, ClockEvaluationResult } from './types';

// Maximum allowed drift between wall clock and monotonic clock within same boot (120 seconds per SRS Section 5.4 / AT-020)
export const MAX_CLOCK_DRIFT_TOLERANCE_MS = 120_000;

export function fetchClockSnapshot(): ClockSnapshot {
  return getNativeClockSnapshot();
}

/**
 * Pure evaluator for clock integrity.
 * Compares two consecutive clock snapshots to detect reboots and wall-clock tampering.
 */
export function evaluateClockIntegrity(
  previous: ClockSnapshot,
  current: ClockSnapshot
): ClockEvaluationResult {
  // 1. Detect device reboot
  const bootCountChanged =
    previous.bootCount !== -1 &&
    current.bootCount !== -1 &&
    current.bootCount > previous.bootCount;

  const monotonicReset = current.elapsedRealtimeMs < previous.elapsedRealtimeMs;

  if (bootCountChanged || monotonicReset) {
    return {
      status: 'REBOOTED',
      wallDeltaMs: current.wallUtcMs - previous.wallUtcMs,
      elapsedDeltaMs: current.elapsedRealtimeMs,
      driftMs: 0,
      isAnomalous: true,
      reason: bootCountChanged
        ? `Boot count increased from ${previous.bootCount} to ${current.bootCount}`
        : `Monotonic elapsed realtime decreased from ${previous.elapsedRealtimeMs} to ${current.elapsedRealtimeMs}`,
    };
  }

  // 2. Compute deltas within same boot
  const wallDeltaMs = current.wallUtcMs - previous.wallUtcMs;
  const elapsedDeltaMs = current.elapsedRealtimeMs - previous.elapsedRealtimeMs;
  const driftMs = Math.abs(wallDeltaMs - elapsedDeltaMs);

  // 3. Check for wall-clock manipulation
  if (driftMs > MAX_CLOCK_DRIFT_TOLERANCE_MS) {
    return {
      status: 'TAMPERED',
      wallDeltaMs,
      elapsedDeltaMs,
      driftMs,
      isAnomalous: true,
      reason: `Clock drift ${driftMs}ms exceeded threshold of ${MAX_CLOCK_DRIFT_TOLERANCE_MS}ms (Wall delta: ${wallDeltaMs}ms, Elapsed delta: ${elapsedDeltaMs}ms)`,
    };
  }

  return {
    status: 'VALID',
    wallDeltaMs,
    elapsedDeltaMs,
    driftMs,
    isAnomalous: false,
  };
}
