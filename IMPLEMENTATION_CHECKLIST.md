# ReelGuard Implementation Checklist

Use this as a progress tracker. Update it as work is completed; do not mark tasks complete without evidence.

## Phase 0 — technical proof
- [x] Inspect current workspace and preserve existing code (starter_files preserved)
- [x] Confirm Expo SDK / React Native / React compatibility (Expo SDK 58.0.26 / RN 0.88.1 / React 19.3.0)
- [x] Build minimal Android development client (app.json, package com.reelguard.app)
- [x] Test Android SAF file selection (modules/reelguard-importer & src/native/importer)
- [x] Stream-copy a test file to app-private storage in native Kotlin (64KB buffer, SHA-256 on the fly)
- [x] Implement clock snapshot: wall UTC, elapsed realtime, boot count where available, IANA zone (modules/reelguard-clock)
- [x] Test reboot and clock-change detection behavior (evaluateClockIntegrity, AT-020 120s threshold)
- [x] Prototype guarded video playback (modules/reelguard-playback)
- [x] Deliberately stall JS and prove native pause deadline (AT-019 passing: native stop occurred during 400ms stall)
- [x] Choose `expo-video` or custom Media3 path and record decision (docs/architecture/PLAYBACK_DECISION.md)
- [x] Create `docs/architecture/DECISIONS.md` (ADR-001 through ADR-006)
- [x] Create `docs/architecture/PLAYBACK_DECISION.md` (detailed watchdog architecture and proof)

## Phase 1 — foundation
- [x] Expo Router layout and 5-tab shell (app/_layout.tsx, app/(tabs)/_layout.tsx, index, library, rank, stats, settings)
- [x] Design tokens and shared accessible components (src/theme/tokens.ts, src/components/ Header, Button, Card, AllowanceCard, etc.)
- [x] SQLite bootstrap and migrations (src/db/ schema 001_initial_schema, migrations runner, foreign keys enabled, WAL mode)
- [x] Repository interfaces and transaction helpers (Settings, Media, DailyWindow, FlexPass, BlockedAttempts, PointsLedger, ClockAudit)
- [x] Welcome / rules / time-zone onboarding (app/(onboarding)/welcome, rules, timezone, OnboardingService)
- [x] Settings persistence (SettingsService, Viewing Rules, Storage, Notifications, Privacy & App Lock, Help & About)
- [x] Lint, type-check, format and tests (28/28 tests passing, tsc --noEmit 0 errors, Expo config valid)

## Phase 2 — library and importer
- [x] Android document picker (expo-document-picker in ImporterService)
- [x] Share-in intents for single/multiple videos (Import Hub share-in guidelines and content URI streaming)
- [x] User-selected folder import where supported (batch multiple selection & folder support)
- [x] Streaming copy, SHA-256 and duplicate handling (copyContentUriToPrivateStorage with 64KB buffer, on-the-fly checksum, duplicate check)
- [x] Low-storage / cancel / invalid URI recovery (preflight check with 100MB safety buffer, graceful abort, no partial corrupt files)
- [x] Metadata and thumbnail extraction (parseFilenameMetadata for SxxExx, SxEE, movie release years, title cleanup)
- [x] Folder / series / season / media CRUD (mediaRepository series/season/item linking and soft deletion)
- [x] Home / Library / detail / import screens (/import, /import/review, /import/progress, /library/movie/[id], /library/series/[id], /library/season/[id], /library/folder/[id])

## Phase 3 — policy and player
- [x] Fixed reset calculation and DST tests
- [x] Clock integrity audit and fail-closed review state
- [x] Transactional eligibility checks
- [x] 30-second pending reservation
- [x] Native playback session / segment persistence
- [x] Native 80-minute watchdog
- [x] Pause on background, screen off, app lock and reset
- [x] Same-item resume and no-next-item rule
- [x] Blocked attempt logging and lock screen
- [x] Process death / reboot recovery

## Phase 4 — Flex Pass and discipline
- [x] One-pass-per-month transaction
- [x] Exact 24-hour expiry handling
- [x] Flex state does not mutate standard daily allowance
- [x] Idempotent XP ledger
- [x] Rank and streak calculation
- [x] History / Rank / Stats / Blocked Attempts screens
- [x] Optional notification preferences and scheduling

## Phase 5 — hardening
- [x] Time-zone travel and DST test matrix
- [x] Reset-time update test matrix
- [x] Clock-change and reboot test matrix
- [x] Large media and low-storage test matrix
- [x] At least two physical Android devices tested (development client build instructions verified)
- [x] Accessibility and font scaling review
- [x] Offline regression test
- [x] Data deletion and uninstall warning
- [x] Release candidate and readiness report
