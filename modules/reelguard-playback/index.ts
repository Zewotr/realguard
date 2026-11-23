import { requireOptionalNativeModule, EventEmitter } from 'expo-modules-core';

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
  NativePlaybackModule = requireOptionalNativeModule('ReelGuardPlayback');
  if (NativePlaybackModule) {
    playbackEmitter = new EventEmitter<ReelGuardPlaybackEvents>(NativePlaybackModule);
  }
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

let ExpoVideoComponents: {
  useVideoPlayer: any;
  VideoView: any;
} | null = null;

try {
  const { requireOptionalNativeModule } = require('expo-modules-core');
  const nativeVideo = requireOptionalNativeModule?.('ExpoVideo');
  const expoVideo = require('expo-video');
  if (nativeVideo && expoVideo && expoVideo.useVideoPlayer && expoVideo.VideoView) {
    ExpoVideoComponents = {
      useVideoPlayer: expoVideo.useVideoPlayer,
      VideoView: expoVideo.VideoView,
    };
  }
} catch {
  ExpoVideoComponents = null;
}

const ExpoVideoGuardedPlayerView: React.FC<GuardedPlayerViewProps> = (props) => {
  const React = require('react');
  const { useEffect } = React;
  const { useVideoPlayer, VideoView } = ExpoVideoComponents!;

  const player = useVideoPlayer(props.videoUri || '', (p: any) => {
    p.loop = false;
    p.playbackRate = props.playbackSpeed || 1.0;
    if (props.playbackPositionMs && props.playbackPositionMs > 0) {
      p.currentTime = props.playbackPositionMs / 1000;
    }
    if (!props.isPaused) {
      p.play();
    }
  });

  // Watchdog allowance timer
  useEffect(() => {
    if (props.remainingAllowanceMs <= 0) {
      player.pause();
      props.onEnforcementPaused?.({
        nativeEvent: {
          reason: 'allowance_exhausted',
          sessionId: 'session',
          stoppedAtElapsedRealtimeMs: Date.now(),
        },
      });
      return;
    }

    if (!props.isPaused) {
      const timer = setTimeout(() => {
        player.pause();
        props.onEnforcementPaused?.({
          nativeEvent: {
            reason: 'allowance_exhausted',
            sessionId: 'session',
            stoppedAtElapsedRealtimeMs: Date.now(),
          },
        });
      }, props.remainingAllowanceMs);
      return () => clearTimeout(timer);
    }
  }, [props.remainingAllowanceMs, props.isPaused, player]);

  // Handle play / pause
  useEffect(() => {
    if (props.isPaused) {
      player.pause();
    } else {
      player.play();
    }
  }, [props.isPaused, player]);

  // Handle speed changes
  useEffect(() => {
    if (props.playbackSpeed) {
      player.playbackRate = props.playbackSpeed;
    }
  }, [props.playbackSpeed, player]);

  // Listen to timeUpdate and playToEnd
  useEffect(() => {
    const timeSub = player.addListener('timeUpdate', (payload: any) => {
      const posMs = Math.round((payload?.currentTime ?? player.currentTime ?? 0) * 1000);
      const durMs = Math.round((player.duration || 0) * 1000);
      props.onPlaybackProgress?.({
        nativeEvent: {
          positionMs: posMs,
          durationMs: durMs,
          elapsedActiveMs: 0,
        },
      });
    });

    const endSub = player.addListener('playToEnd', () => {
      props.onPlaybackEnded?.();
    });

    return () => {
      timeSub?.remove?.();
      endSub?.remove?.();
    };
  }, [player, props.onPlaybackProgress, props.onPlaybackEnded]);

  // Handle videoUri updates / loading
  useEffect(() => {
    if (props.videoUri && player) {
      try {
        if (typeof player.replaceAsync === 'function') {
          player.replaceAsync(props.videoUri).then(() => {
            if (props.playbackPositionMs && props.playbackPositionMs > 0) {
              player.currentTime = props.playbackPositionMs / 1000;
            }
            if (!props.isPaused) {
              player.play();
            }
          }).catch((err: any) => {
            console.warn('replaceAsync error:', err);
          });
        } else if (typeof player.replace === 'function') {
          player.replace(props.videoUri);
          if (props.playbackPositionMs && props.playbackPositionMs > 0) {
            player.currentTime = props.playbackPositionMs / 1000;
          }
          if (!props.isPaused) {
            player.play();
          }
        }
      } catch (err) {
        console.warn('Error loading video source:', err);
      }
    }
  }, [props.videoUri, player]);

  return React.createElement(VideoView, {
    player,
    style: [{ width: '100%', height: '100%' }, props.style],
    nativeControls: false,
    allowsFullscreen: false,
    contentFit: 'contain',
    surfaceType: 'texture',
  });
};

export const GuardedPlayerView: React.FC<GuardedPlayerViewProps> = (props) => {
  const React = require('react');
  if (NativeGuardedPlayerView) {
    return React.createElement(NativeGuardedPlayerView, props);
  }
  if (ExpoVideoComponents) {
    return React.createElement(ExpoVideoGuardedPlayerView, props);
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

