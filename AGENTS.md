# ReelGuard — Antigravity Workspace Rules

You are the engineering agent working on ReelGuard. Treat this file as persistent project guidance.

## Read these project sources first

Before implementation, read:

1. `PRD.md` — product intent, UX, scope, architecture, delivery phases and acceptance criteria.
2. `SRS_v1.0.md` — normative business rules, detailed SQLite schema, algorithm, edge cases and acceptance tests.
3. `ReelGuard_Clickable_Prototype_v1.html` — visual and interaction reference for the 27-screen UX.

When sources appear to conflict, follow the locked product decisions in PRD/SRS and record any genuine ambiguity in `docs/architecture/DECISIONS.md`. Do not silently change product rules.

## Non-negotiable product invariants

- Android only for v1; single local user; offline-first; no account/backend required.
- Fixed daily reset (default 00:00) in a saved IANA time zone; not a rolling 24-hour allowance.
- One unique movie OR one unique episode per daily window.
- Maximum 80 minutes / 4,800,000 ms of actual active foreground playback per standard daily window.
- Same media ID may resume within that window while time remains. A different media ID is blocked once actual playback has begun.
- The item allowance is consumed only when the native player actually enters active playback, not when a detail/player screen opens or media is loading.
- One 24-hour Flex Pass per calendar month; it bypasses both restrictions and does not modify standard daily state.
- Copy user-selected media into app-private storage. Never delete the source automatically.
- Blocked attempts are logged but earn zero XP and have no automatic XP penalty.
- No YouTube downloader/scraper/DRM bypass, no access to private Telegram/VidMate directories, and no device-wide blocking claims.
- No video upload, ad SDK, third-party analytics, location or unrelated app-usage collection in v1.

## Critical technical constraint: native playback enforcement

A JavaScript timer is not sufficient as the hard-stop mechanism. The native Android player/watchdog must pause playback even if the JS thread stalls. Run the Phase 0 proof first. Try `expo-video`; if a native watchdog cannot reliably control the underlying player, use a custom Media3/ExoPlayer guarded view via an Expo native module. Do not proceed to a full player implementation without a passing physical-device proof and `docs/architecture/PLAYBACK_DECISION.md`.

## Engineering standards

- Use the SDK-compatible Expo packages via `npx expo install`; do not force mismatched React Native/Expo versions.
- TypeScript strict mode. Avoid `any`; explain any unavoidable escape hatch.
- Keep policy logic deterministic and framework-independent; unit-test it.
- SQLite is the persistent source of truth. UI/Zustand state is not authoritative for allowance, Flex Pass, playback usage or XP.
- UI calls feature services/repositories; UI must not write policy tables directly.
- Use transactions for playback eligibility, pass activation, daily-window evaluation and XP ledger writes.
- Use idempotency keys for XP awards and state evaluation.
- Native clock uses Android monotonic elapsed realtime within a boot. Never compare monotonic timestamps across reboots.
- Store relative private-storage keys in SQLite, not long-term external content URIs.
- Stream-copy large files in Kotlin. Never read a movie into JS memory.
- Treat native events as untrusted until session ID/boot count/current state are checked.
- Keep modules small, named by feature and responsibilities. Avoid giant screens/components.
- Use centralized design tokens based on the prototype; default light theme, calm green/mint surfaces, accessible contrast.
- No autoplay-next, background playback or PiP in v1.
- No fake buttons, dead-end routes, hardcoded success toasts for unimplemented native actions, or simulated production behavior presented as real.

## Agent workflow

1. Inspect the current workspace before editing. Preserve existing work.
2. State the milestone/phase you are implementing and the acceptance criteria it will satisfy.
3. Implement only the smallest coherent phase requested. Do not generate the entire app in one pass.
4. Run formatting, lint, type-check, unit tests and relevant Android build/test commands available.
5. Fix regressions caused by your changes. Clearly state any test that could not be run and why.
6. Update `docs/implementation/STATUS.md` and architecture decisions.
7. Report changed files, commands run, results, remaining risks and next task.

Do not ask the user to repeat decisions already fixed in PRD/SRS. When implementation details remain open, verify current official docs and package compatibility, choose the simplest safe option, and document the decision.

For new bug fixes don't create new file use existing file unless it is neccessary
