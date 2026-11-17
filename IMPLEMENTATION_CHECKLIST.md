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
- [ ] Expo Router layout and 5-tab shell
- [ ] Design tokens and shared accessible components
- [ ] SQLite bootstrap and migrations
- [ ] Repository interfaces and transaction helpers
- [ ] Welcome / rules / time-zone onboarding
- [ ] Settings persistence
- [ ] Lint, type-check, format and tests

## Phase 2 — library and importer
- [ ] Android document picker
- [ ] Share-in intents for single/multiple videos
- [ ] User-selected folder import where supported
- [ ] Streaming copy, SHA-256 and duplicate handling
- [ ] Low-storage / cancel / invalid URI recovery
- [ ] Metadata and thumbnail extraction
- [ ] Folder / series / season / media CRUD
- [ ] Home / Library / detail / import screens

## Phase 3 — policy and player
- [ ] Fixed reset calculation and DST tests
- [ ] Clock integrity audit and fail-closed review state
- [ ] Transactional eligibility checks
- [ ] 30-second pending reservation
- [ ] Native playback session / segment persistence
- [ ] Native 80-minute watchdog
- [ ] Pause on background, screen off, app lock and reset
- [ ] Same-item resume and no-next-item rule
- [ ] Blocked attempt logging and lock screen
- [ ] Process death / reboot recovery

## Phase 4 — Flex Pass and discipline
- [ ] One-pass-per-month transaction
- [ ] Exact 24-hour expiry handling
- [ ] Flex state does not mutate standard daily allowance
- [ ] Idempotent XP ledger
- [ ] Rank and streak calculation
- [ ] History / Rank / Stats / Blocked Attempts screens
- [ ] Optional notification preferences and scheduling

## Phase 5 — hardening
- [ ] Time-zone travel and DST test matrix
- [ ] Reset-time update test matrix
- [ ] Clock-change and reboot test matrix
- [ ] Large media and low-storage test matrix
- [ ] At least two physical Android devices tested
- [ ] Accessibility and font scaling review
- [ ] Offline regression test
- [ ] Data deletion and uninstall warning
- [ ] Release candidate and readiness report
