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

  toggleScreenOrientation(): boolean {
    if (NativePlaybackModule?.toggleScreenOrientation) {
      return NativePlaybackModule.toggleScreenOrientation();
    }
    return false;
  },

  setScreenOrientation(isLandscape: boolean): boolean {
    if (NativePlaybackModule?.setScreenOrientation) {
      return NativePlaybackModule.setScreenOrientation(isLandscape);
    }
    return true;
  },

  addEnforcementListener(listener: (event: EnforcementPausedEvent) => void) {
    if (playbackEmitter) {
      return playbackEmitter.addListener('onEnforcementPaused', listener);
    }
    return { remove: () => {} };
  },
};

export interface GuardedPlayerViewProps {
  videoUri: string;
  remainingAllowanceMs: number;
  playbackPositionMs?: number;
  isPaused?: boolean;
  playbackSpeed?: number;
  captionsEnabled?: boolean;
  onEnforcementPaused?: (event: { nativeEvent: EnforcementPausedEvent }) => void;
  onPlaybackProgress?: (event: { nativeEvent: { positionMs: number; durationMs: number; elapsedActiveMs: number } }) => void;
  onPlaybackEnded?: () => void;
  style?: any;
}

let NativeGuardedPlayerView: React.ComponentType<GuardedPlayerViewProps> | null = null;
if (NativePlaybackModule) {
  try {
    const { requireNativeViewManager } = require('expo-modules-core');
    NativeGuardedPlayerView = requireNativeViewManager('ReelGuardPlayback');
  } catch {
    NativeGuardedPlayerView = null;
  }
}

export const GuardedPlayerView: React.FC<GuardedPlayerViewProps> = (props) => {
  const React = require('react');
  if (NativeGuardedPlayerView) {
    return React.createElement(NativeGuardedPlayerView, props);
  }
  // Fallback placeholder for tests and dev environments
  const { View, Text } = require('react-native');
  return React.createElement(
    View,
    {
      style: [
        { backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
        props.style,
      ],
    },
    React.createElement(
      Text,
      { style: { color: '#fff' } },
      'Guarded Player (Safe Guard View Active)'
    )
  );
};

