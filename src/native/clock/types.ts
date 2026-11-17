export type ClockSnapshot = {
  wallUtcMs: number;          // System.currentTimeMillis()
  elapsedRealtimeMs: number; // SystemClock.elapsedRealtime(), includes deep sleep
  bootCount: number;          // Settings.Global.BOOT_COUNT where available, -1 if inaccessible
  timeZoneId: string;         // IANA zone from Android runtime
};

export type ClockIntegrityStatus = 'VALID' | 'TAMPERED' | 'REBOOTED';

export type ClockEvaluationResult = {
  status: ClockIntegrityStatus;
  wallDeltaMs: number;
  elapsedDeltaMs: number;
  driftMs: number;
  isAnomalous: boolean;
  reason?: string;
};

