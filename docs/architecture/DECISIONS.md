# Architecture Decisions — ReelGuard

This document records the foundational architectural decisions for ReelGuard, established in Phase 0 in alignment with `PRD.md` and `SRS_v1.0.md`.

---

## ADR-001: Mobile Framework and Runtime Platform

- **Status:** Accepted
- **Context:** ReelGuard is an intentional-viewing offline media player for Android designed to enforce strict viewing boundaries (one movie/episode and up to 80 minutes per daily window). It requires access to Android Storage Access Framework (SAF), private app storage, hardware-monotonic timers, and reliable native video playback controls.
- **Decision:** Build ReelGuard as an Expo SDK 58 / React Native 0.88 / React 19.3 application using TypeScript in strict mode. Expo Modules API (`expo-modules-core`) is used to author native Android Kotlin modules for capabilities requiring direct platform access (clock bridge, streaming importer, and playback watchdog).
- **Consequences:**
  - Modern, robust toolchain with type safety across the entire application.
  - Native Kotlin modules are cleanly isolated in `modules/` with autolinking and well-defined TypeScript interfaces.
  - Full compatibility with official Expo packages (`expo-router`, `expo-video`, `expo-sqlite`, `expo-file-system`, `expo-document-picker`).

---

## ADR-002: Persistence Architecture and Source of Truth

- **Status:** Accepted
- **Context:** Allowance, playback sessions, Flex Pass status, and XP records must survive app crashes, task termination, and device reboots. UI state stores must not be authoritative for business invariants.
- **Decision:** SQLite via `expo-sqlite` is the sole persistent authority.
  - All allowance checks, reservations, and mutations execute inside atomic SQLite transactions (`BEGIN IMMEDIATE`).
  - Zustand stores serve strictly as ephemeral UI caches and presentation state.
  - Feature services and repositories encapsulate all database access; UI components never query or mutate policy tables directly.
  - Foreign key constraints (`PRAGMA foreign_keys = ON;`) and WAL mode (`PRAGMA journal_mode = WAL;`) are enforced on database initialization.
- **Consequences:**
  - Zero state drift between UI and policy enforcement.
  - Deterministic recovery on cold launch following unexpected shutdown.

---

## ADR-003: Clock Bridge and Tampering Mitigation

- **Status:** Accepted
- **Context:** A user might adjust the device wall clock forward or backward to circumvent the 80-minute limit or force an early daily reset.
- **Decision:** Implement a native Android clock bridge (`reelguard-clock`) exposing:
  ```ts
  type ClockSnapshot = {
    wallUtcMs: number;          // System.currentTimeMillis()
    elapsedRealtimeMs: number; // SystemClock.elapsedRealtime() (includes deep sleep)
    bootCount: number;          // Settings.Global.BOOT_COUNT (-1 if inaccessible)
    timeZoneId: string;         // IANA zone identifier from Android runtime
  };
  ```
  - Active playback duration is tracked exclusively using `elapsedRealtimeMs` during a single boot session.
  - Anomaly detection checks whether the delta between consecutive wall-clock reads diverges from the monotonic elapsed delta by more than 120,000 ms within the same boot.
  - If a clock tampering anomaly is detected, the engine transitions to a fail-closed review state, blocking new playback starts until the next valid fixed reset boundary.
- **Consequences:**
  - Playback cannot be extended by changing the device time while watching.
  - Reset calculations remain rooted in the saved IANA time zone rather than ephemeral device timezone changes.

---

## ADR-004: Native SAF Importer and App-Private Storage

- **Status:** Accepted
- **Context:** User media files may be multiple gigabytes in size (e.g., 1080p feature films). Reading media into JavaScript memory would trigger Out-Of-Memory (OOM) crashes. Additionally, long-term external content URIs can become invalid or revoked by Android.
- **Decision:** Implement a native Kotlin streaming file copier (`reelguard-importer`):
  - Resolves `content://` URIs opened via Android Storage Access Framework (`ACTION_OPEN_DOCUMENT`).
  - Streams bytes from `ContentResolver.openInputStream(uri)` directly to an app-private destination (`context.filesDir/media/<id>.<ext>`) using a 64 KB buffer.
  - Simultaneously calculates the SHA-256 digest on the fly as bytes flow through the stream.
  - Preflights available disk space before initiating the copy (requiring file size + 100 MB buffer).
  - Never buffers whole files in JavaScript or native heap.
  - Stores only relative private storage paths (e.g., `media/uuid.mp4`) in SQLite.
  - Never automatically deletes or modifies the user's source file.
- **Consequences:**
  - Large video files (2 GB+) import safely with linear memory usage (~64 KB).
  - App-private storage ensures guaranteed readability and protection from external modifications.

---

## ADR-005: Playback Watchdog and Native Enforcement Gate

- **Status:** Accepted
- **Context:** In React Native, JavaScript executes on a dedicated single thread. If that thread stalls due to heavy computation, garbage collection, or UI re-renders, JS timers (`setInterval`, `setTimeout`) will not fire. A video player running on native threads (ExoPlayer) would continue playing past the 80-minute daily allowance.
- **Decision:** Implement native watchdog enforcement (`reelguard-playback`) directly on the Android platform layer.
  - The watchdog holds an independent native Android `Handler` / timer running on the Android main looper.
  - When playback begins, the watchdog is armed with `deadlineRealtimeMs = SystemClock.elapsedRealtime() + remainingAllowanceMs`.
  - When the deadline is reached, native code immediately calls `player.pause()` on the underlying player directly, independent of the JavaScript thread.
  - Deliberate JavaScript thread stalls prove that playback stops within 1,000 ms of the deadline (satisfying AT-019).
  - Detailed design is documented in `docs/architecture/PLAYBACK_DECISION.md`.

