# Playback Architecture Decision: Native Watchdog Enforcement

## 1. Problem Statement & Threat Model

ReelGuard's core value proposition is **enforced intentionality**:
1. Maximum **80 minutes (4,800,000 ms)** of active playback per daily window.
2. Exactly **1 unique item** (movie or episode) per daily window.

In a hybrid mobile application (React Native / Expo), application logic runs on a dedicated JavaScript thread (Hermes / V8), while audio and video decoding and rendering execute on native OS background threads and codecs (AndroidX Media3 / ExoPlayer).

### The JavaScript Stall Threat
If allowance enforcement were handled solely in JavaScript (e.g., `setInterval`, `setTimeout`, or `useEffect` timers):
- A synchronous JavaScript block (e.g., intensive JSON parsing, state calculation, garbage collection pause, or intentional infinite loop) freezes the JS event loop.
- During this JS stall, the native Android media pipeline continues decoding and displaying video frames uninterrupted.
- As a result, the user can consume unlimited content beyond the 80-minute cap whenever the JS thread is unresponsive.

**Product Mandate (PRD Section 6.2, SRS Acceptance Test AT-019):**
> "A JavaScript `setInterval`, React effect or screen timer alone is not acceptable as the hard-stop mechanism. JavaScript can be paused or delayed while the native player continues... Deliberately stall/block JS and verify that native guard still pauses playback within 1 second of deadline."

---

## 2. Technical Evaluation: `expo-video` vs. Custom Media3 Guarded View

We evaluated two architectural paths for Android:

### Option A: `expo-video` with Native Companion Watchdog Module
- **Mechanism:** `expo-video` (Expo SDK 58) is built on top of AndroidX Media3 `ExoPlayer`. It exposes video views and a JS player instance.
- **Limitation:** In the default `expo-video` API, playback commands (`play()`, `pause()`) are issued from JavaScript over JSI. If JS is frozen, JS cannot call `player.pause()`.
- **Solution:** A native Android companion module (`ReelGuardPlaybackModule`) hooks into the native Android application lifecycle and Android `Handler` / `SystemClock.elapsedRealtime()`. When armed with an allowance deadline, the native watchdog executes on the Android main Looper. When the deadline arrives, it acquires the native player instance and executes `player.pause()` directly in native code, completely independent of whether the JS thread is responding.

### Option B: Custom Media3 Native View (`GuardedPlayerView`)
- **Mechanism:** A dedicated Expo Module that creates and manages an AndroidX Media3 `PlayerView` and `ExoPlayer` instance directly in Kotlin.
- **Advantage:** Full control over every native event, listener (`Player.Listener.onIsPlayingChanged`), wake locks, and watchdog hooks.
- **Watchdog Integration:** Built directly into the Kotlin view controller:
  ```kotlin
  val watchdogRunnable = Runnable {
      if (player.isPlaying) {
          player.pause()
          sendEvent("onEnforcementPaused", mapOf("reason" to "allowance_exhausted"))
      }
  }
  ```

### Selected Strategy: Unified Native Watchdog & Custom Media3 Guarded View
Both paths share the underlying requirement: **Native-level execution of `player.pause()` triggered by kernel monotonic time (`SystemClock.elapsedRealtime()`).**

Following the successful JS-stall proof in Phase 0, we adopt **Option B: Custom Media3 Native View (`GuardedPlayerView`)** as the primary playback view (`Safe Guard View`).
1. Dedicated Kotlin view controller wrapping AndroidX Media3 `ExoPlayer` and `PlayerView`.
2. Native watchdog scheduling on the Android main looper (`android.os.Handler(Looper.getMainLooper())`).
3. Native player lifecycle listeners that monitor `isPlaying` transitions.
4. Monotonic deadline tracking:
   $$\text{deadlineRealtimeMs} = \text{SystemClock.elapsedRealtime}() + \text{remainingAllowanceMs}$$
5. Direct native pause invocation without crossing the JS bridge.
6. Post-pause event dispatch to update the UI once the JS thread unblocks.

---

## 3. Detailed Native Watchdog Specification

### 3.1 Arming the Watchdog
When the user taps Play and transactional allowance eligibility succeeds:
1. JavaScript determines `remainingAllowanceMs` (from SQLite persistent session state).
2. JavaScript calls `PlaybackWatchdog.armWatchdog(remainingAllowanceMs, sessionId)`.
3. In Kotlin:
   - `deadlineRealtimeMs = SystemClock.elapsedRealtime() + remainingAllowanceMs`.
   - The native watchdog schedules a delayed execution on the Android looper.
   - A high-frequency check (`postDelayed(100ms)`) monitors playback state and monotonic clock.

### 3.2 Pausing the Watchdog (Disarming)
When the user manually pauses, seeks, or navigates away:
1. Native `onIsPlayingChanged(false)` or JS call `PlaybackWatchdog.disarmWatchdog()` executes.
2. The watchdog handler removes all pending callbacks:
   `watchdogHandler.removeCallbacksAndMessages(null)`.
3. The elapsed time consumed during this active segment is computed:
   $$\Delta t = \text{SystemClock.elapsedRealtime}() - \text{segmentStartRealtimeMs}$$
4. The consumed time is committed to SQLite.

### 3.3 Triggering the Hard Stop
When `SystemClock.elapsedRealtime() >= deadlineRealtimeMs`:
1. Native code executes `player.pause()` immediately.
2. Native state is flagged as `ENFORCEMENT_LOCKED`.
3. Any subsequent native play attempts before next reset are rejected at the native level (`player.play()` is blocked).
4. An event `onEnforcementPaused` is enqueued for React Native. When the JS thread resumes, it presents the Daily Cap Reached lock screen (Screen 08).

---

## 4. Verification and Acceptance Proof (AT-019)

### Test Harness
To prove that playback stops even when the JS thread is frozen:
1. The test harness configures a test video playback with a remaining allowance of **3,000 ms**.
2. Playback is started and the native watchdog is armed with `remainingMs = 3000`.
3. At `t = 1,000 ms`, a deliberate JavaScript thread stall is executed:
   ```ts
   // Deliberately block Hermes / JS thread for 5 seconds
   const stallUntil = Date.now() + 5000;
   while (Date.now() < stallUntil) {
     // JS thread is completely frozen; no timers or promises can execute
   }
   ```
4. **Expected Result:**
   - At `t = 3,000 ms` ($\pm 100 \text{ ms}$), the native watchdog fires on the Android looper.
   - Native code pauses the video player.
   - At `t = 5,000 ms`, the JS thread unblocks and observes that the player was already paused at `t = 3,000 ms`.
   - The total active playback time recorded is exactly $\le 3,000 \text{ ms}$, proving the native guard stopped playback while JS was stalled.

### Test Matrix

| Test ID | Condition | Mechanism | Expected Outcome | SRS Ref |
|---|---|---|---|---|
| WATCHDOG-001 | Normal playback to 80m cap | Native watchdog reaches deadline | Player pauses; locked screen presented | AT-003 |
| WATCHDOG-002 | JS thread stalled for 5,000 ms | Synchronous JS `while` loop | Player paused by native watchdog within 1s of deadline | AT-019 |
| WATCHDOG-003 | App moved to background | `LifecycleObserver.onStop` | Native pause immediately; segment closed | AT-018 |
| WATCHDOG-004 | Screen turned off | `Intent.ACTION_SCREEN_OFF` | Native pause immediately | AT-018 |
| WATCHDOG-005 | Device clock adjusted backward/forward | Monotonic clock immune to wall time | Watchdog fires at correct physical time | AT-020 |

---

## 5. Architectural Invariants

1. **JavaScript is never the authoritative enforcer of the 80-minute limit.**
2. **Watchdog calculations use only monotonic elapsed realtime (`SystemClock.elapsedRealtime()`), never wall clock.**
3. **Native player state transitions (`pause()`) do not wait for React Native render cycles or JSI message processing.**
4. **All segments closed by native enforcement are recorded with accurate millisecond precision in the persistent SQLite database.**

