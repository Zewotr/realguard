import { requireNativeModule, EventEmitter } from 'expo-modules-core';

export type ArmWatchdogResult = {
  armed: boolean;
  deadlineRealtimeMs: number;
  sessionId: string;
};

export type DisarmWatchdogResult = {
  disarmed: boolean;
  elapsedActiveMs: number;
};

export type EnforcementPausedEvent = {
  reason: string;
  sessionId: string;
  stoppedAtElapsedRealtimeMs: number;
};

export type ReelGuardPlaybackEvents = {
  onEnforcementPaused: (event: EnforcementPausedEvent) => void;
  onWatchdogTick: (event: { remainingMs: number }) => void;
};

let NativePlaybackModule: any = null;
let playbackEmitter: EventEmitter<ReelGuardPlaybackEvents> | null = null;

try {
  NativePlaybackModule = requireNativeModule('ReelGuardPlayback');
  playbackEmitter = new EventEmitter<ReelGuardPlaybackEvents>(NativePlaybackModule);
} catch {
  NativePlaybackModule = null;
  playbackEmitter = null;
}

// Simulated fallback state for tests and dev
let simulatedArmed = false;
let simulatedLocked = false;
let simulatedDeadline = 0;
let simulatedArmStart = 0;
let simulatedSessionId = '';

export const PlaybackWatchdog = {
  armWatchdog(remainingAllowanceMs: number, sessionId: string): ArmWatchdogResult {
    if (NativePlaybackModule?.armWatchdog) {
      return NativePlaybackModule.armWatchdog(remainingAllowanceMs, sessionId);
    }
    simulatedArmed = true;
    simulatedLocked = false;
    simulatedArmStart = Date.now();
    simulatedDeadline = simulatedArmStart + remainingAllowanceMs;
    simulatedSessionId = sessionId;
    return {
      armed: true,
      deadlineRealtimeMs: simulatedDeadline,
      sessionId,
    };
  },

  disarmWatchdog(): DisarmWatchdogResult {
    if (NativePlaybackModule?.disarmWatchdog) {
      return NativePlaybackModule.disarmWatchdog();
    }
    const elapsed = simulatedArmed ? Math.max(0, Date.now() - simulatedArmStart) : 0;
    simulatedArmed = false;
    simulatedSessionId = '';
    return {
      disarmed: true,
      elapsedActiveMs: elapsed,
    };
  },

  isWatchdogArmed(): boolean {
    if (NativePlaybackModule?.isWatchdogArmed) {
      return NativePlaybackModule.isWatchdogArmed();
    }
    return simulatedArmed;
  },

  isEnforcementLocked(): boolean {
    if (NativePlaybackModule?.isEnforcementLocked) {
      return NativePlaybackModule.isEnforcementLocked();
    }
    return simulatedLocked;
  },

  getRemainingWatchdogMs(): number {
    if (NativePlaybackModule?.getRemainingWatchdogMs) {
      return NativePlaybackModule.getRemainingWatchdogMs();
    }
    if (!simulatedArmed) return 0;
    return Math.max(0, simulatedDeadline - Date.now());
  },

  resetEnforcementLock(): boolean {
    if (NativePlaybackModule?.resetEnforcementLock) {
      return NativePlaybackModule.resetEnforcementLock();
    }
    simulatedLocked = false;
    return true;
  },

  addEnforcementListener(listener: (event: EnforcementPausedEvent) => void) {
    if (playbackEmitter) {
      return playbackEmitter.addListener('onEnforcementPaused', listener);
    }
    return { remove: () => {} };
  },
};
