# ReelGuard Implementation Status

**Current Milestone:** Phase 5 — Hardening and Release Candidate  
**Status:** COMPLETE (All Phase 5 requirements verified, tested, and passing — Release Candidate Ready)  
**Date:** 2026-11-19  

---

## Phase Summary Matrix

| Phase | Description | Status | Evidence / Notes |
|---|---|---|---|
| **Phase 0** | **Technical proof / architecture gate** | **COMPLETE** | Tests passing (13/13), ADRs written, Expo 58 compatibility verified, AT-019 proved |
| **Phase 1** | **Project foundation & design system** | **COMPLETE** | 5-tab Expo Router navigation, design tokens, SQLite bootstrap & migrations (15 tables), repositories, onboarding & settings persistence |
| **Phase 2** | **Library and importer** | **COMPLETE** | Media3 Safe Guard View (`GuardedPlayerView`), SAF picker, metadata parser (SxxExx, movies, year), preflight storage check, 64KB streaming copy, duplicate handling, import review & progress, movie/series/season/folder detail screens |
| **Phase 3** | **Allowance engine and guarded playback** | **COMPLETE** | Boundary & DST calculation service, ClockIntegrityGuard, PolicyEngine with 30s reservation, PlaybackSessionService (monotonic deltas, budget clamping, crash recovery), Screen 14 Player (`/player/[mediaId]`), Screen 15 Playback Lock modal |
| **Phase 4** | **Flex Pass, discipline and insights** | **COMPLETE** | Monthly Flex Pass (one-per-month transaction, 24h duration, planned_exception), DisciplineService (idempotent XP ledger, 10 XP daily compliance, streak milestones +5/15/50 XP, rank thresholds), Screen 16/17 (`/pass`), Screen 18 (`/history`), Screen 19 (`/rank`), Screen 20 (`/stats`), Screen 21 (`/history/blocked`) |
| **Phase 5** | **Hardening and release candidate** | **COMPLETE** | Hardening test matrix (time zone travel, DST transitions, reset staging, clock tampering, reboot recovery, storage buffer), Release Candidate Report (`docs/release/RELEASE_CANDIDATE_REPORT.md`), 79/79 tests passing |

---

## Phase 2 Deliverable Verification

### 1. Custom Media3 Safe Guard View (`modules/reelguard-playback`)
- Adopted Option B: Custom AndroidX Media3 View (`GuardedPlayerView.kt`).
- Direct integration with native looper watchdog running `ExoPlayer.pause()` at kernel monotonic deadline independently of JavaScript.
- TypeScript component with graceful fallback for development and Expo Go.
- Updated `docs/architecture/PLAYBACK_DECISION.md`.

### 2. Intelligent Metadata Parser (`src/features/importer/metadataParser.ts`)
- Pure, unit-tested filename parsing:
  - Detects `SxxExx` TV episodes (e.g. `Breaking.Bad.S01E02.mkv` -> Series: "Breaking Bad", Season: 1, Episode: 2).
  - Detects `1x03` SxEE pattern.
  - Detects movie release years (e.g. `Inception.2010.mp4` -> Title: "Inception", Year: 2010).
  - Strips noisy release tags (`1080p`, `x264`, `BluRay`, `HEVC`, `WEBRip`, etc.).

### 3. Native Streaming Importer Service (`src/features/importer/importerService.ts`)
- SAF document picker integration (`expo-document-picker`).
- Preflight storage verification: checks available disk space against total bytes + 100 MB safety buffer.
- Duplicate detection: queries `media_items` table by filename and SHA-256 before copy.
- 64 KB chunked streaming copy via native Kotlin bridge into app-private storage (`context.filesDir/media/...`).
- Auto-creates and links `media_series`, `media_seasons`, and `media_items` in SQLite upon completion.
- Safe cancellation without corrupted or partial file state.

### 4. Import & Library Screens (`app/import/`, `app/library/`)
- `app/import/index.tsx` (Screen 10): Import Hub with Choose Files, Select Folder, and Share options.
- `app/import/review.tsx` (Screen 12): Review selected items, toggle include/skip, duplicate badge, storage status.
- `app/import/progress.tsx` (Screen 13): Streaming progress bar, per-file streaming indicator, cancel button, completion screen.
- `app/library/movie/[id].tsx` (Screen 9): Movie detail with artwork, file metadata, resume position, favorite toggle, delete modal, and allowance eligibility indicator.
- `app/library/series/[id].tsx` (Screen 7): Series overview with season listing and episode counts.

### 5. Expo Go & Runtime Navigation Fixes
- Removed render-phase `<Redirect>` race in `app/index.tsx` in favor of asynchronous, tick-safe `router.replace` navigation.
- Removed competing imperative navigation `useEffect` from `app/_layout.tsx` to prevent root stack mounting race conditions.
- Explicitly registered stack screens in `app/(onboarding)/_layout.tsx`.
- Removed deprecated `extra.router.asyncRoutes` web configuration in `app.json`.
- All 87 unit tests and Android Metro bytecode bundling (1269 modules) verified passing.
- `app/library/season/[id].tsx` (Screen 8): Ordered episode list with play controls (no autoplay next episode).
- `app/library/folder/[id].tsx` (Screen 6): Collection/folder contents.
- `app/(tabs)/library.tsx` & `app/(tabs)/index.tsx`: Updated with live `useFocusEffect` hooks to dynamically reflect imported titles.

### 5. Safe Area & Bottom Tab Accessibility Fix
- Resolved issue where built-in phone navigation (Android 3-button navigation bar or gesture pill) overlapped the bottom 5-tab bar.
- `app/(tabs)/_layout.tsx`: Replaced fixed height with dynamic safe area calculation:
  - `bottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 24 : 12)`
  - `tabBarHeight = 56 + bottomInset`
  - `paddingBottom: bottomInset`
  - `tabBarItemStyle: { height: 48, ... }` ensuring WCAG 48x48dp touch targets.
- All 5 tab screens (`index.tsx`, `library.tsx`, `rank.tsx`, `stats.tsx`, `settings.tsx`):
  - Updated `<SafeAreaView>` with `edges={['top', 'left', 'right']}` to prevent double bottom inset.
  - Increased scroll content `paddingBottom` to `110` so the bottommost scroll content clears the tab bar.

---

## Phase 3 Deliverable Verification

### 1. Pure Boundary & DST Calculation Service (`src/features/allowance/dailyWindowService.ts`)
- Calculates `[windowStartUtcMs, windowEndUtcMs)` and `localDateKey` for default 00:00 or custom reset times.
- Accurately resolves DST spring-forward gaps to the first valid instant after gap (SRS 3.4).
- Resolves DST fall-back overlaps to the first occurrence (SRS 3.4).
- Lazy evaluation: closes expired windows and creates fresh windows at boundary crossing.
- Staged reset setting updates: user reset/timezone changes are queued and apply only at the next boundary without granting duplicate allowances.

### 2. Transactional Policy Engine & 30-Second Reservation (`src/features/allowance/policyEngine.ts`)
- Implements normative `requestPlayback(mediaId, clockSnapshot)`:
  - Validates media existence and ready import status.
  - Checks ClockIntegrityGuard (blocks with `CLOCK_REVIEW_REQUIRED` if anomaly detected).
  - Checks active Flex Pass (bypasses restrictions if active).
  - Enforces 4,800,000 ms (80-minute) cap with `DAILY_TIME_EXHAUSTED`.
  - 30-second pending reservation prevents file loading / startup failures from consuming daily item allowance.
  - Cancelling player before active playback clears reservation immediately.
  - Blocks different items with `DIFFERENT_ITEM_PENDING` or `DIFFERENT_ITEM_ALREADY_CONSUMED`.
  - Same-item resume permitted as long as budget remains.
  - Commits item allowance in SQLite transaction on `onPlaybackBecameActive`.

### 3. Active Playback Monotonic Accounting & Crash Recovery (`src/features/player/playbackSessionService.ts`)
- Charges viewing allowance strictly via Android monotonic `elapsedRealtimeMs` deltas.
- Zero charge during pause, buffering, or seeking.
- Clamps charged elapsed time to remaining budget so standard allowance never exceeds 4,800,000 ms.
- Crash recovery: cleanly closes orphaned sessions and segments after process death or device reboot.

### 4. Guarded Player Screen (Screen 14) & Playback Lock Modal (Screen 15)
- `app/player/[mediaId].tsx`: Guarded player UI with remaining allowance countdown, 5-minute warning banner, 1-minute critical banner, custom seek/playback controls.
- `src/components/PlaybackLockView.tsx`: Respectful, calm lock screen explaining exact restriction reasons without shame and offering "Resume Today's Title", "Use Monthly Flex Pass", or "Return to Library".
- AppState lifecycle hook pauses playback and closes segment immediately when app backgrounds or screen locks.

---

## Phase 4 Deliverable Verification

### 1. Monthly Flex Pass Service (`src/features/flexpass/flexPassService.ts`)
- Exactly one 24-hour activation per calendar month, calculated in the user's saved rule time zone (`month_key` = `YYYY-MM`).
- Rejects secondary activations in the same month (`MONTH_ALREADY_USED`) and active overlap (`ACTIVE_PASS_EXISTS`).
- Overlapping daily windows are tagged `planned_exception` so they preserve compliance streaks without producing daily XP.
- Does not modify or reset the standard daily window's pre-existing consumed item or playback counters.
- Expiry checks mark pass `status = 'expired'` at 86,400,000 ms.

### 2. Idempotent Discipline & Rank Engine (`src/features/discipline/disciplineService.ts`)
- Evaluates compliance when daily windows close:
  - 10 XP awarded once with unique idempotent event key `daily_compliant_${windowId}`.
  - Re-evaluating a window (e.g. after restart or crash recovery) produces 0 duplicate XP (AT-015).
- Calculates consecutive compliant streaks across closed windows; planned exceptions maintain streaks.
- Streak milestone bonuses: +5 XP for 3 days, +15 XP for 7 days, +50 XP for 30 days.
- Maps total XP to 5 rank tiers: Beginner (0–99), Focused (100–249), Disciplined (250–499), Consistent (500–899), Master (900+).

### 3. Screen Integrations
- `app/pass.tsx` (Screens 16 & 17): Live Flex Pass hub with active countdown, monthly entitlement status, rules review, and confirmation modal.
- `app/(tabs)/rank.tsx` (Screen 19): Live rank title, description, XP progress bar, next rank threshold, current streak, and compliant window count.
- `app/(tabs)/stats.tsx` (Screen 20): Mindful metrics showing today's playback minutes, current streak, activated passes, compliant days, and in-app blocked attempts counter.
- `app/history/index.tsx` (Screen 18): Combined viewing history showing completed daily windows and milestone XP event ledger.
- `app/history/blocked.tsx` (Screen 21): Chronological blocked attempts log with neutral behavioral reflection and 0 XP impact.

---

## Post-Phase 5 Feature: Integrated Player & Series Progression Enhancements

### 1. Guarded Player Media Controls (`modules/reelguard-playback`, `app/player/[mediaId].tsx`)
- **Variable Playback Speed:** Added interactive speed selector (`0.75x`, `1.0x`, `1.25x`, `1.5x`, `2.0x`) wired to Media3 `ExoPlayer.setPlaybackSpeed()`.
- **Wall-Clock Monotonic Accounting (SRS 7.4):** Playback speed changes do not multiply time deducted from the 80-minute budget; active viewing time is counted strictly in monotonic elapsed realtime.
- **Captions / Subtitles Toggle:** Added `[CC]` toggle button linked to `GuardedPlayerView` and Media3 `setTrackTypeDisabled(C.TRACK_TYPE_TEXT, !enabled)`.
- **Post-Playback Completion Modal:** When playback completes (`onPlaybackEnded`), presents the user with a prompt:
  - *Delete File & Free Storage*: Soft-deletes media item in SQLite and removes the local file from private app storage to prepare the queue for tomorrow.
  - *Keep in Library*: Preserves the file in the library and returns to the previous screen.

### 2. Series Episode Queue Tags & Dynamic Lock Symbol (`app/library/season/[id].tsx`, `src/components/MediaRow.tsx`)
- **Dynamic Episode Status Tags:**
  - `NEXT`: Displayed below the title of today's active or next unwatched episode in sequence.
  - `WATCHED`: Displayed below completed episodes kept in the library (position $\ge$ 90% or completed playback session).
  - `WAITING`: Displayed below subsequent episodes queued for future daily windows.
- **Dynamic Lock Symbol:**
  - Placed on the right side of the episode row with `🔒` for upcoming or locked episodes.
  - For "that day's episode" (`NEXT`), the lock symbol is automatically deleted/removed and replaced with the active `Play` or `Resume` button.
  - Tapping a locked episode presents a calm, explanatory alert about the daily allowance rules and queue progression.
  - When Flex Pass is active, all lock symbols are removed and all episodes can be played.

### 3. Zero-Copy File Path Reference & Folder Import (`modules/reelguard-importer`, `src/features/importer/`, `app/import/`, `app/library/folder/`)
- **Zero-Copy Path Referencing**: Media items import directly by file URI / path reference with persisted SAF permissions (`takePersistableUriPermission`), consuming 0 MB of duplicated storage in app-private space and preserving phone storage.
- **Screen Orientation Rotate Controls**: Added interactive rotate button (`🔄 Rotate` / `⛶`) to both the top controls pill and the timeline bar in `PlayerScreen`, invoking native Android looper `toggleScreenOrientation()` without external dependencies.
- **Responsive Screen Play/Pause**: Disabled default Media3 controller (`playerView.useController = false`) to eliminate touch interception conflicts; tapping the video surface or the center button provides immediate play/pause response.
- **Folder Address Scanner & Import**: Enhanced Import Hub with a folder scanner dialog allowing users to enter/paste folder addresses (e.g. `/storage/emulated/0/Download/Series`); automatically imports all videos inside and groups them into a library collection.
- **Folder Queue Lock & Tag Integration**: Applied daily window enforcement and series progression to `FolderDetailScreen` (`app/library/folder/[id].tsx`):
  - Automatically deletes the lock symbol for "that day's video" (`NEXT`) and shows `Play` / `Resume`.
  - Displays `🔒` on the right side for upcoming or locked videos.
  - Renders `NEXT`, `WATCHED`, and `WAITING` tags below titles.
  - Fully unlocks when Flex Pass is active.
- **Video Player Integration & Real Surface Rendering**:
  - Identified root cause in Expo Go: custom Kotlin modules (`requireNativeViewManager('ReelGuardPlayback')`) are not bundled into Expo Go, resulting in a fallback placeholder.
  - Implemented `ExpoVideoGuardedPlayerView` in `modules/reelguard-playback/index.ts` using `expo-video` (`VideoView` and `useVideoPlayer`), rendering and decoding real video on physical devices in Expo Go with full playback progress, seeking, rate, watchdog timer, and playToEnd listeners.
  - Added layout bound overrides (`onLayout`, `onMeasure`) and `playWhenReady = true` in `GuardedPlayerView.kt` so native builds render full-screen video surfaces without sizing issues.
- **Direct Storage Folder Permission & Episode Fetching**:
  - Implemented `handlePickStorageFolder()` using Android Storage Access Framework (`requestDirectoryPermissionsAsync`).
  - Added "📂 Choose Storage Folder" prominent action cards in both `app/import/index.tsx` and `app/(tabs)/library.tsx`.
  - Upon granting permission, reads directory contents (`readDirectoryAsync`), filters video extensions, creates or updates the folder in SQLite, and immediately navigates straight into `/library/folder/[id]` so the user instantly sees all episodes.
- **Folder & Season Queue Tags & Dynamic Lock Symbol**:
  - Automatically deletes the lock symbol for "that day's video" (`NEXT`) and shows `Play` / `Resume`.
  - Shows `🔒` lock symbol for upcoming episodes with `WAITING` status tag.
  - Shows `WATCHED` status tag for completed videos.
  - Tapping a locked episode displays clear educational alerts explaining daily limits and midnight reset.
  - Fully removes locks when 24h Flex Pass is active.
- **Full Media Player Controls & Completion Prompt**:
  - Integrated speed selector (`0.75x`, `1.0x`, `1.25x`, `1.5x`, `2.0x`), captions toggle (`[CC]`), screen rotate button (`🔄 Rotate` / `⛶ 90°`), and 10s skip controls.
  - Integrated completion dialog prompting user to delete the finished file to free storage and unlock the next episode for tomorrow, or keep it in the library.
- **Lock Key Visibility in List View Mode**:
  - Wired `isLocked` state in `app/(tabs)/library.tsx` list view.
  - Locked videos display a high-contrast 40x40dp lock icon `🔒` on the right side.
  - Active/next unlocked videos display green `Play`/`Resume` buttons with `NEXT` tag.
  - Tapping locked rows opens alerts explaining the daily 80-minute allowance or sequence rules.
- **Duration-Based Unlocking & Mid-Video 80-Minute Halt**:
  - Users can unlock and watch media until the 80-minute daily budget is filled.
  - If 80 minutes is reached in the middle of playback: immediately halts playback, saves `playback_position_ms` in SQLite, closes the segment, and redirects to HomeScreen (`/(tabs)`).
  - HomeScreen displays a prominent alert banner: *"Daily 80-Minute Limit Reached — Playback paused at {mm:ss}. Allowance resets at {time}."*
- **20-Minute Video Import Filter**:
  - Added native `MediaMetadataRetriever` extraction in `ReelGuardImporterModule.kt` and `getVideoDurationMs` in `src/native/importer`.
  - Both folder scanning and file picker automatically filter out videos shorter than 20 minutes (`< 1,200,000 ms`), alerting the user of excluded short clips.
- **Pointer-Based Storage Architecture & Visual Video Decoding**:
  - Retains original storage path pointers (`/storage/emulated/0/...` or `content://...`) without copying files into cache or app-private storage, consuming 0 MB of duplicate storage like VLC and MX Player.
  - Fixed URI pointer resolution in `app/player/[mediaId].tsx` ensuring absolute filesystem paths are prefixed with `file://`.
  - Configured `ExpoVideoGuardedPlayerView` with `surfaceType: 'texture'`, explicit 100% dimensions, and dynamic `replaceAsync` source loading so the video surface visually renders and decodes on physical devices.
- **Cinematic Startup Splash & App Icon Configuration**:
  - Configured `app.json` splash image pointing to `assets/logo.png` with `#0d1a15` dark background and adaptive icon foreground.
  - Redesigned `app/index.tsx` to render a branded startup screen with smooth fade-in, "RealGuard Movies" typography, and illuminated mint progress bar, replacing the plain black-text-on-white screen.
- **"What You Can Do" First-Time User Onboarding Guide**:
  - Created interactive 5-step feature tour in `app/(onboarding)/guide.tsx` detailing zero-storage pointer importing, 80-minute daily budget, sequential locking/unlocking, monthly Flex Pass, and player controls.
  - Added "See what you can do with app" CTA in `app/(onboarding)/welcome.tsx` with option to skip directly to rules.
  - Linked guide into Settings menu under "Support & Transparency".
- **Developer Profile (@Zewotr) & Live GitHub Integration**:
  - Built `app/settings/developer.tsx` presenting developer profile for Zewotr Lamesginew (@Zewotr) with dynamic GitHub API fetching (`https://api.github.com/users/Zewotr`) and graceful offline fallback.
  - Showcases bio, location (Addis Ababa, Ethiopia), repositories, followers, tech stack, and featured systems (RealGuard Movies, LendSwift, YunMall, Medcare, Siraye).
- **"Buy Me a Coffee" Multi-Rail Support**:
  - Built `app/settings/donate.tsx` supporting both local Ethiopian rails (Telebirr with USSD dialer, Commercial Bank of Ethiopia / CBE, Bank of Abyssinia, Jami) and international payment methods (BuyMeACoffee, Bybit UID, USDT TRC-20, USDT BEP-20, Bitcoin).
  - Wired into `app/(tabs)/settings.tsx` with dedicated "Developer & Community" section.
- **Imported File & Folder Removal Actions**:
  - Added `removeFolder(folderId)` to `MediaRepository` with soft-deletion of assigned media items and SQLite folder cleanup.
  - Enhanced `MediaRow` component with `onPressRemove` support and a dedicated 36x36dp remove button (`✕`) across Library, Folder, and Season screens.
  - Implemented imported folders overview in `app/(tabs)/library.tsx` with direct `✕ Remove` button for each folder and item.
  - Added folder-level remove action in `app/library/folder/[id].tsx` header.
  - Added safety confirmation alerts across all remove actions ensuring user awareness that original storage files remain safe.
- **Privacy Clear Data Foreign Key Fix & Static Home Header**:
  - Resolved `FOREIGN KEY constraint failed` error on "Clear App Data" by disabling foreign key enforcement (`PRAGMA foreign_keys = OFF;`) during the wipe, deleting in strict reverse dependency order across all 15 tables, and re-enabling foreign key integrity.
  - Added a static `Header` to the HomeScreen (`app/(tabs)/index.tsx`) displaying the "RealGuard Movies" title, branded logo emblem, and direct Flex Pass action button fixed above the scrollable content.
  - Upgraded the shared `Header` component to display the app launcher icon on all top-level tab screens.
- **App Guide Routing Exemption**:
  - Resolved automatic redirection bug in `app/_layout.tsx` where users opening `(onboarding)/guide` after completing onboarding were immediately redirected to `/(tabs)`.
  - Added explicit exemption `!isGuideScreen` allowing the feature tour to be explored completely without premature redirection.
- **Pre-Bundle Dockerization (< 30 MB Constraint)**:
  - Containerized the application prior to bundling with an ultra-lightweight, multi-stage, production-grade Docker architecture.
  - Base Image: `alpine:3.20` (~7.4 MB uncompressed).
  - Pre-bundle Source Footprint: `/app` containing `app/`, `src/`, `modules/`, `assets/`, `package.json`, `app.json`, `tsconfig.json` (~1.35 MB).
  - Total Docker Image Footprint: **~8.8 MB** (strictly < 30 MB limit; ~30% of ceiling).
  - `.dockerignore`: Excludes heavy host `node_modules` (661 MB), `.tools` (199 MB), `.git` (5.1 MB), and build caches, ensuring build context is < 2 MB.
  - Dedicated unprivileged user: `appuser:appgroup` (UID/GID 10001).
  - Custom entrypoint `docker-entrypoint.sh` with `info`, `verify`, `size`, `health`, and `serve` commands.
  - Orchestration: `docker-compose.yml` for instant startup and testing.
  - Automated Jest test suite `src/__tests__/docker.test.ts` validating Docker files, permissions, and size assertions.

---

## Test Execution Summary

```
PASS src/__tests__/hardeningMatrix.test.ts
PASS src/__tests__/docker.test.ts
PASS src/features/allowance/__tests__/policyEngine.test.ts
PASS src/native/playback/__tests__/playbackWatchdog.test.ts
PASS src/features/discipline/__tests__/disciplineService.test.ts
PASS src/db/__tests__/migrations.test.ts
PASS src/features/flexpass/__tests__/flexPassService.test.ts
PASS src/features/player/__tests__/playbackSessionService.test.ts
PASS src/features/importer/__tests__/importerService.test.ts
PASS src/features/allowance/__tests__/dailyWindowService.test.ts
PASS src/native/clock/__tests__/clock.test.ts
PASS src/native/importer/__tests__/importer.test.ts
PASS src/repositories/__tests__/repositories.test.ts
PASS src/features/__tests__/services.test.ts
PASS src/features/importer/__tests__/metadataParser.test.ts

Test Suites: 15 passed, 15 total
Tests:       87 passed, 87 total
Snapshots:   0 total
```

- **Typecheck (`tsc --noEmit`):** 0 errors, exit code 0
- **Expo Config (`expo config --type public`):** Valid, package `com.reelguard.app`, exit code 0
- **Development Environment & Fast Refresh:** Added `react-refresh` (`^0.19.0`) to resolve Babel Fast Refresh transform dependency in development mode; verified development Metro bundle compilation (`1,407 modules`).
