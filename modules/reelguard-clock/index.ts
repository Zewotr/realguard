import { requireOptionalNativeModule } from 'expo-modules-core';

export type ClockSnapshot = {
  wallUtcMs: number;
  elapsedRealtimeMs: number;
  bootCount: number;
  timeZoneId: string;
};

let NativeClockModule: { getClockSnapshot(): ClockSnapshot } | null = null;
try {
  NativeClockModule = requireOptionalNativeModule('ReelGuardClock');
} catch {
  NativeClockModule = null;
}

export function getNativeClockSnapshot(): ClockSnapshot {
  if (NativeClockModule?.getClockSnapshot) {
    return NativeClockModule.getClockSnapshot();
  }
  // Fallback for non-Android / development / tests
  return {
    wallUtcMs: Date.now(),
    elapsedRealtimeMs: typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(),
    bootCount: 1,
    timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  };
}

