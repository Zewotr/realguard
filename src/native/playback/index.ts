import { PlaybackWatchdog, EnforcementPausedEvent } from 'modules/reelguard-playback';
import { PlaybackWatchdogStatus, WatchdogPauseEvent } from './types';

export class PlaybackEnforcementService {
  private activeSessionId: string | null = null;
  private onPauseCallback: ((event: WatchdogPauseEvent) => void) | null = null;
  private subscription: { remove: () => void } | null = null;

  constructor() {
    this.subscription = PlaybackWatchdog.addEnforcementListener(
      (event: EnforcementPausedEvent) => {
        this.handleEnforcementPaused(event);
      }
    );
  }

  /**
   * Arms the native watchdog with the verified remaining allowance.
   * Native Android looper enforces pause at kernel monotonic deadline.
   */
  startGuardedPlayback(remainingAllowanceMs: number, sessionId: string): boolean {
    if (PlaybackWatchdog.isEnforcementLocked()) {
      return false;
    }
    if (remainingAllowanceMs <= 0) {
      return false;
    }

    this.activeSessionId = sessionId;
    const result = PlaybackWatchdog.armWatchdog(remainingAllowanceMs, sessionId);
    return result.armed;
  }

  /**
   * Disarms the watchdog upon user pause, navigation, or segment completion.
   * Returns milliseconds of active playback consumed.
   */
  stopGuardedPlayback(): number {
    const result = PlaybackWatchdog.disarmWatchdog();
    this.activeSessionId = null;
    return result.elapsedActiveMs;
  }

  getStatus(): PlaybackWatchdogStatus {
    return {
      isArmed: PlaybackWatchdog.isWatchdogArmed(),
      isLocked: PlaybackWatchdog.isEnforcementLocked(),
      remainingAllowanceMs: PlaybackWatchdog.getRemainingWatchdogMs(),
      activeSessionId: this.activeSessionId,
    };
  }

  setOnEnforcementPaused(callback: (event: WatchdogPauseEvent) => void) {
    this.onPauseCallback = callback;
  }

  resetLock(): void {
    PlaybackWatchdog.resetEnforcementLock();
  }

  private handleEnforcementPaused(event: EnforcementPausedEvent) {
    this.activeSessionId = null;
    if (this.onPauseCallback) {
      this.onPauseCallback({
        reason: event.reason as any,
        sessionId: event.sessionId,
        stoppedAtElapsedRealtimeMs: event.stoppedAtElapsedRealtimeMs,
      });
    }
  }

  dispose() {
    if (this.subscription) {
      this.subscription.remove();
      this.subscription = null;
    }
  }
}

export const playbackEnforcementService = new PlaybackEnforcementService();
export * from './types';
export { GuardedPlayerView, PlaybackWatchdog } from 'modules/reelguard-playback';
export type { GuardedPlayerViewProps } from 'modules/reelguard-playback';
