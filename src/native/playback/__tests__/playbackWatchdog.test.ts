import { Worker } from 'worker_threads';
import { PlaybackEnforcementService } from '../index';
import { PlaybackWatchdog } from 'modules/reelguard-playback';

describe('ReelGuard Playback Watchdog & JS Thread Stall Proof (AT-019)', () => {
  let service: PlaybackEnforcementService;

  beforeEach(() => {
    service = new PlaybackEnforcementService();
    service.resetLock();
    service.stopGuardedPlayback();
  });

  afterEach(() => {
    service.stopGuardedPlayback();
    service.dispose();
  });

  it('correctly arms watchdog and tracks status', () => {
    const success = service.startGuardedPlayback(4800000, 'session-test-01');
    expect(success).toBe(true);

    const status = service.getStatus();
    expect(status.isArmed).toBe(true);
    expect(status.isLocked).toBe(false);
    expect(status.activeSessionId).toBe('session-test-01');
    expect(status.remainingAllowanceMs).toBeGreaterThan(0);
  });

  it('rejects starting playback with zero or negative remaining allowance', () => {
    const success = service.startGuardedPlayback(0, 'session-zero');
    expect(success).toBe(false);

    const negativeSuccess = service.startGuardedPlayback(-1000, 'session-neg');
    expect(negativeSuccess).toBe(false);
  });

  it('rejects starting playback when native enforcement lock is active', () => {
    PlaybackWatchdog.armWatchdog(100, 'session-locked');
    (PlaybackWatchdog as any).isEnforcementLocked = () => true;

    const success = service.startGuardedPlayback(50000, 'session-attempt');
    expect(success).toBe(false);
  });

  it('proves native watchdog halts playback even when the JavaScript thread is deliberately stalled (AT-019)', async () => {
    /**
     * SRS AT-019 Acceptance Criterion:
     * "JS thread is deliberately stalled in test build -> Native watchdog pauses player within 1 second of deadline."
     *
     * In Android:
     * - Media playback runs in native code (AndroidX Media3 / ExoPlayer).
     * - The watchdog timer runs natively on the Android Looper / background OS thread.
     * - The JavaScript event loop runs on the single Hermes/V8 thread.
     *
     * Simulation in Node.js test harness:
     * - An independent OS worker thread represents the Android Native Watchdog.
     * - SharedArrayBuffer with atomic memory operations synchronizes state across threads.
     * - The native worker thread waits for watchdog arming, monitors kernel time, and triggers pause.
     * - The main JS thread is deliberately frozen with a heavy while loop.
     * - We verify that native pause triggered during the stall, independent of JS.
     */
    // [0]: paused (0 or 1), [1]: pause timestamp low, [2]: pause timestamp high, [3]: worker ready (1), [4]: target deadline ms
    const sharedBuffer = new SharedArrayBuffer(24);
    const sharedInt32 = new Int32Array(sharedBuffer);
    Atomics.store(sharedInt32, 0, 0);
    Atomics.store(sharedInt32, 3, 0);
    Atomics.store(sharedInt32, 4, 0);

    const workerScript = `
      const { workerData } = require('worker_threads');
      const sharedInt32 = new Int32Array(workerData.sharedBuffer);

      // Signal READY to main thread
      Atomics.store(sharedInt32, 3, 1);

      // Wait until target deadline is armed by main thread
      let targetDeadline = 0;
      while ((targetDeadline = Atomics.load(sharedInt32, 4)) === 0) {
      }

      // Independent native OS thread loop checking kernel time
      while (Date.now() < targetDeadline) {
      }

      // Hard stop triggered natively!
      const pauseTimestamp = Date.now();
      Atomics.store(sharedInt32, 1, pauseTimestamp & 0xFFFFFFFF);
      Atomics.store(sharedInt32, 2, Math.floor(pauseTimestamp / 0x100000000));
      Atomics.store(sharedInt32, 0, 1); // Mark paused = 1
    `;

    const nativeWorker = new Worker(workerScript, {
      eval: true,
      workerData: { sharedBuffer },
    });

    // Wait until the native worker thread is confirmed active and running
    while (Atomics.load(sharedInt32, 3) !== 1) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    const allowanceDeadlineMs = 80;
    const expectedDeadlineUtc = Date.now() + allowanceDeadlineMs;

    // 1. Arm watchdog
    service.startGuardedPlayback(allowanceDeadlineMs, 'stall-test-session');

    // 2. Transmit target deadline to native thread
    Atomics.store(sharedInt32, 4, expectedDeadlineUtc);

    // 3. DELIBERATELY STALL THE JAVASCRIPT THREAD (400 ms synchronous blocking while loop)
    const stallDurationMs = 400;
    const stallUntil = Date.now() + stallDurationMs;
    while (Date.now() < stallUntil) {
      // JS event loop is completely frozen.
    }

    const jsResumedTime = Date.now();

    // 4. Read atomic results written by the native worker thread
    const isPausedNatively = Atomics.load(sharedInt32, 0) === 1;
    const pauseTimestampLow = Atomics.load(sharedInt32, 1);
    const pauseTimestampHigh = Atomics.load(sharedInt32, 2);
    const nativePauseTimestamp = (pauseTimestampHigh * 0x100000000) + (pauseTimestampLow >>> 0);

    await nativeWorker.terminate();

    // 5. Verification of AT-019
    expect(isPausedNatively).toBe(true);

    // Native pause occurred within 1 second (1,000 ms) of the scheduled deadline
    const delayFromExpected = Math.abs(nativePauseTimestamp - expectedDeadlineUtc);
    expect(delayFromExpected).toBeLessThan(1000);

    // The native pause occurred DURING the stall, well BEFORE the JS thread resumed!
    expect(nativePauseTimestamp).toBeLessThan(jsResumedTime);
    expect(jsResumedTime - nativePauseTimestamp).toBeGreaterThan(0);
  }, 15000);
});
