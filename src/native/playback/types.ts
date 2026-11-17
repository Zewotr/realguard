export type PlaybackWatchdogStatus = {
  isArmed: boolean;
  isLocked: boolean;
  remainingAllowanceMs: number;
  activeSessionId: string | null;
};

export type WatchdogPauseEvent = {
  reason: 'allowance_exhausted' | 'manual_pause' | 'backgrounded' | 'screen_off' | 'simulation_trigger';
  sessionId: string;
  stoppedAtElapsedRealtimeMs: number;
};

