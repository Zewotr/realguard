# ReelGuard Implementation Checklist

Use this as a progress tracker. Update it as work is completed; do not mark tasks complete without evidence.

## Phase 0 — technical proof
- [ ] Inspect current workspace and preserve existing code
- [ ] Confirm Expo SDK / React Native / React compatibility
- [ ] Build minimal Android development client
- [ ] Test Android SAF file selection
- [ ] Stream-copy a test file to app-private storage in native Kotlin
- [ ] Implement clock snapshot: wall UTC, elapsed realtime, boot count where available, IANA zone
- [ ] Test reboot and clock-change detection behavior
- [ ] Prototype guarded video playback
- [ ] Deliberately stall JS and prove native pause deadline
- [ ] Choose `expo-video` or custom Media3 path and record decision
- [ ] Create `docs/architecture/DECISIONS.md`
- [ ] Create `docs/architecture/PLAYBACK_DECISION.md`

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
