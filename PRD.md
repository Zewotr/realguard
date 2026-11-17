# ReelGuard — Product Requirements Document (PRD)

**Version:** 1.0  
**Status:** Approved implementation brief for Antigravity  
**Date:** 17 November 2026  
**Platform:** Android (v1)  
**Product type:** Offline-first personal media library and intentional-viewing companion

> **Product promise:** Enjoy entertainment intentionally, without allowing entertainment to take over the day.

This PRD is the product and delivery brief for the coding agent. The accompanying `SRS_v1.0.md` is the detailed normative requirements source, including the full SQLite schema, policy pseudocode, acceptance tests and platform constraints. `ReelGuard_Clickable_Prototype_v1.html` is the UX reference. Read all three before implementation.

---

## 1. Product vision

ReelGuard is a private Android media library that helps a person watch downloaded movies and series deliberately. It combines local video organization with a predictable daily viewing allowance, a once-per-calendar-month 24-hour Flex Pass, and neutral behavioral feedback.

ReelGuard is not a streaming service, downloader, parental-control product, clinical treatment, or guaranteed device-wide blocker. It enforces rules only for media copied into and played through ReelGuard. It must communicate that boundary clearly and never claim that it can stop playback in YouTube, Telegram, another player, another device, or an exported copy.

### 1.1 Problem

A user may repeatedly open another episode or movie, continue after intending to stop, or lose track of time. Common video players provide playback, but do not help the user maintain a self-imposed limit. ReelGuard makes the limit explicit, enforces it inside its own player, and provides a calm record of viewing behavior.

### 1.2 Product goals

1. Make it easy to collect and organize a personal offline library.
2. Let a user import videos from Android Files, compatible document providers, supported share intents, Telegram downloads and VidMate downloads when Android exposes a readable file URI.
3. Store an independent private copy of each imported video so ReelGuard can control its own playback path.
4. Enforce one unique movie or episode and no more than 80 minutes of active foreground playback in each fixed daily window.
5. Permit one explicitly activated 24-hour Flex Pass per calendar month, temporarily bypassing both daily restrictions.
6. Make blocked actions, viewing history, consistency, ranks and trends understandable without shame or manipulative gamification.
7. Keep all core features usable offline, without an account or cloud dependency.

### 1.3 Success measures

The product succeeds when:

- A user can import, classify, find and play a local video without internet.
- A new media item cannot start after a different media item has started in the current daily window.
- Actual active playback stops at 80:00, with no more than one second of overshoot under normal operating conditions.
- Pause, backgrounding, screen lock, app restart, reset-time changes and Flex Pass expiry do not incorrectly grant extra time or an extra title.
- Import cancellation, low storage, duplicate files and unsupported providers fail safely without creating playable partial records.
- Every restriction state explains why playback is blocked and when it can become available again.
- User data and media remain local in v1.

Do not optimize for time spent in ReelGuard, number of blocked attempts, or number of videos imported. Those would reward the wrong behavior.

---

## 2. Locked product decisions

Treat these decisions as product invariants. Do not change them to simplify implementation.

| Decision | Requirement |
|---|---|
| Platform | Android only for v1 |
| User model | One local owner; no sign-in or account |
| Connectivity | Offline-first; no internet required for core features |
| Daily reset | Fixed clock time, not a rolling 24-hour window |
| Initial reset time | 12:00 AM / 00:00 |
| Time zone | Save the IANA time-zone ID used at onboarding; travel must not silently change the rule zone |
| Daily content limit | One unique movie OR one unique episode per daily window |
| Daily time limit | 80 minutes (4,800,000 ms) of actual foreground playback |
| Resume | The same media item can resume within the same daily window while time remains |
| Monthly exception | One activation per calendar month in the saved rule time zone |
| Flex Pass duration | Exactly 24 hours from activation |
| Flex Pass effect | Temporarily bypasses both the one-item limit and 80-minute limit |
| Media storage | Copy files to ReelGuard app-private internal storage |
| Source file | Never delete the original automatically |
| Backend | None in v1; optional backup is a future phase only |
| Import from YouTube | No YouTube downloader, scraper or DRM bypass; only import an independently available file the user is authorized to use |
| Device-wide blocking | Explicitly out of scope |

### 2.1 Exact daily-window behavior

- The default reset is midnight in the saved rule time zone.
- A daily window is `[windowStart, windowEnd)`. It starts at the most recent configured reset occurrence and ends at the next configured reset occurrence in the saved time zone.
- At the reset boundary, pause any active video, close the prior playback segment and create the next allowance state. Unused minutes do not roll over.
- A title consumes the daily item slot only after the native player confirms that actual playback has begun. Merely viewing details, opening the player, loading or failing to decode a file must not consume it.
- Once an item starts, the user can pause/resume that same stable `media_item_id` any number of times while the daily window is active and the time budget remains.
- A different movie/episode stays blocked even if the first title used less than 80 minutes.
- Paused, buffering, loading, seeking while not actively playing, background and Picture-in-Picture time do not count. Background playback and PiP are disabled in v1.
- The player pauses when the 80-minute budget is exhausted. The current position is persisted and normal playback remains unavailable until the next daily window unless a Flex Pass is active.

### 2.2 Reset preference changes and time zones

- Initial reset time is 00:00. User can choose another fixed time in Settings.
- Store an IANA time-zone identifier, not just a UTC offset.
- A reset-time or time-zone change is staged. It becomes active only after the current window ends at its already-established boundary. It must never create an immediate second allowance.
- Resolve DST gaps to the first valid instant after the gap; when a local time occurs twice, use the first occurrence. Persist the resolved UTC boundary for audit.
- Do not silently follow the device time zone when a user travels. Show a time-zone mismatch notice and let the user explicitly review/change the rule zone.

### 2.3 Flex Pass behavior

- One Flex Pass may be activated per calendar month, keyed to the saved rule zone.
- It remains active for precisely 24 hours after activation. No stacking or cancellation/refund.
- Confirmation must show the exact activation and expiry timestamps and state that the month’s pass is being used.
- While active, both daily rules are bypassed. Flex playback is recorded with mode `flex` and does not modify the standard daily window’s `consumed_media_id` or `used_playback_ms`.
- Daily windows continue to advance normally while the pass is active.
- On expiry, pause playback and immediately re-evaluate the current standard daily window. A prior consumed item/time state remains unchanged.
- If a pass overlaps the next month, the next month’s pass can be activated only after the active pass expires. Do not stack passes.

### 2.4 Discipline and XP

- Standard compliant daily window: +10 XP when that window closes and is evaluated as compliant.
- Streak bonuses: 3 consecutive compliant windows +5 XP; 7 +15 XP; 30 +50 XP. Each milestone is awarded once per streak occurrence.
- Flex-Pass-overlapped windows are marked `planned_exception`; they award no daily XP and do not break an existing streak.
- Clock-integrity-anomaly windows are excluded until resolved.
- Blocked attempts are recorded and shown, but award zero XP and do not cause automatic XP penalties. Never reward repeated attempts to bypass restrictions.
- Ranks: Beginner 0–99 XP; Focused 100–249; Disciplined 250–499; Consistent 500–899; Master 900+.
- A compliant window means the in-app policy remained intact and clock integrity was reliable. A blocked attempt is not a policy breach: the user respected the restriction because playback did not begin.
- Analytics must say **In-app blocked attempts** and must not imply that ReelGuard observed behavior in other apps.

---

## 3. Target user and primary jobs

### Primary user

A person who enjoys movies and series, keeps local copies on an Android phone, and wants a firm but understandable boundary around recreational viewing.

### Jobs to be done

- “When I download a movie or episode, I want to store it in one private library so I can find it later.”
- “When I start watching, I want the app to show my remaining time and enforce the limit without requiring me to watch the clock.”
- “When I try to open a different title after using my daily slot, I want a clear explanation rather than a confusing error.”
- “When I choose my monthly exception, I want to understand the exact 24-hour period before confirming.”
- “When I review my habits, I want factual feedback and progress, not guilt or pressure.”

### Primary journeys

1. **First run:** Welcome → rules → time-zone confirmation → Home. Ask no broad storage permission at launch.
2. **Import:** Import hub → Android system picker or supported Share intent → review selection → copy progress → metadata confirmation → Library.
3. **Organize:** Library → Series → Season → Episode, or Library → Movie detail. Allow title/type/series/season/episode edits.
4. **Watch:** Detail → eligibility check → player. Start slot only when native playback starts. Display remaining allowance.
5. **Blocked action:** Attempt a new title or exhausted resume → block → log event → show exact reason and next eligible time.
6. **Flex Pass:** Pass overview → confirmation → active pass. Expiry pauses playback and restores standard rules.
7. **Reflect:** History, Blocked Attempts, Rank and Stats show transparent local records.

---

## 4. Information architecture and screen requirements

Use the provided clickable prototype as the visual and interaction reference. Implement all 27 screens below. The five persistent bottom tabs are **Home, Library, Rank, Stats, Settings**. Detail pages, import, history and playback use stack routes/modal flows.

| # | Screen / suggested route | Required UX and behavior |
|---:|---|---|
| 1 | Welcome — `/(onboarding)/welcome` | Explain the product, privacy-first/offline design, and honest limit: only ReelGuard playback is controlled. Primary CTA: Continue. No permission prompt. |
| 2 | Rule setup — `/(onboarding)/rules` | Clearly visualize “one movie OR one episode” and “80 minutes of actual playback”; show fixed reset control, default 00:00, and simple Flex Pass explanation. |
| 3 | Time-zone confirmation — `/(onboarding)/timezone` | Show the detected IANA zone in human-readable form; explain that travel does not silently change it. Confirm before entering the app. |
| 4 | Home — `/(tabs)/index` | Prominent allowance card with state, remaining minutes, used/total, next reset, current permitted item, quick Import CTA, current rank/streak summary, and Flex Pass entry. Avoid overcrowding. |
| 5 | Library — `/(tabs)/library` | Search, Movies/Series filters, collections/folders, sort options, clear import action, empty state. Search should remain usable with large libraries. |
| 6 | Folder detail — `/library/folder/[id]` | List contained movies/series; rename/sort collection; empty state and item overflow actions. |
| 7 | Series detail — `/library/series/[id]` | Artwork, title, description/year if provided, season list, episode progress. No autoplay of next episode. |
| 8 | Season detail — `/library/season/[id]` | Ordered episodes, duration, resume position and current eligibility. Each episode opens its detail before play if blocked. |
| 9 | Movie detail — `/library/movie/[id]` | Artwork, title, runtime, file metadata, resume position, favorite/edit/delete controls, and clear eligibility state. |
| 10 | Import hub — `/import` | Options: Choose Files, Select Folder, Share from another app. Explain Telegram/VidMate imports require Android to expose a readable URI. |
| 11 | System picker — native Android | Use Android document picker/tree picker. App handles success/cancel/provider errors without crash. This is native UI, not a custom imitation. |
| 12 | Import review — `/import/review` | Selected filenames, file sizes, detected type, duplicate/unsupported status, free-space estimate, include/skip controls and edit metadata. |
| 13 | Import progress — `/import/progress` | Per-file and total progress, cancel/retry, queued/failed/completed states. Never show a partial file as playable. |
| 14 | Player — `/player/[mediaId]` | Video, standard remaining-time indicator, play/pause/seek, title, exit. Disable PiP/background playback. Pause on app background, screen-off, reset and allowance expiry. No autoplay next episode. |
| 15 | Playback lock — modal/screen | Distinguish `different item`, `80 minutes used`, `daily window ended`, `Flex Pass expired` and `clock review`. State next available time, show only valid next action. Never shame. |
| 16 | Flex Pass — `/pass` | Show status (available/used/active), remaining active time, current month and pass history. Explain exactly what it unlocks. |
| 17 | Flex Pass confirmation — modal | Explicit irreversible confirmation. Show exact start and expiry time, current month key and “both restrictions are paused for 24 hours.” Cancel is the safe default. |
| 18 | History — `/history` | Calendar/list of sessions, daily windows, planned exception days and pass events. Filters by week/month. |
| 19 | Rank — `/(tabs)/rank` | Rank, XP total, progress to next rank, current streak, milestone explanation and achievements. Explain how XP is earned. |
| 20 | Stats — `/(tabs)/stats` | Daily/weekly/monthly viewing minutes, compliant windows, titles, in-app blocked attempts, pass use and simple trend charts. Do not gamify low usage as failure. |
| 21 | Blocked Attempts — `/history/blocked` | Timestamp, target title if known, attempt type and reason. Empty state encourages reflection. No XP/penalty controls. |
| 22 | Settings — `/(tabs)/settings` | Entry points to Viewing Rules, Storage, Notifications, Privacy/App Lock and Help/About; concise summary of reset and offline status. |
| 23 | Viewing Rules — `/settings/rules` | Show locked 80-minute/one-item policy, reset time, saved rule zone and pending changes. Changes apply after current window closes. |
| 24 | Storage — `/settings/storage` | Private library size, item list, available storage, missing/corrupt file states, safe removal. Explain app uninstall/data-clear consequence. |
| 25 | Notifications — `/settings/notifications` | Reminders off by default; explain before OS permission prompt. Optional next-window, pass-expiry and weekly reflection reminders. |
| 26 | Privacy & App Lock — `/settings/privacy` | Explain exactly what stays local. Optional app PIN/biometric convenience gate, hide titles in notifications, and carefully confirmed data deletion. |
| 27 | Help & About — `/settings/about` | Supported formats, import help, offline behavior, YouTube/legal limitation, device-wide blocking limitation, diagnostics summary and version. |

### 4.1 Global interaction rules

- On every relevant screen show an accurate state: `Available`, `In progress`, `Used`, `Time exhausted`, `Flex Pass active`, or `Clock review required`.
- Locked CTAs remain understandable; do not simply disable them without explanation. Open the lock explanation and log the attempt only when the user explicitly requests playback.
- Opening a title detail page is not a blocked attempt. Tapping Play/Resume and being rejected is.
- Keep the main action obvious. Avoid multiple equal-weight buttons on the same screen.
- Use confirmation for destructive actions and Flex Pass activation; do not confirm routine navigation.
- Use skeleton/loading, empty, error, success and permission-denied states. All lists must support large libraries and text scaling.
- Avoid infinite-scroll autoplay, autoplay-next, binge-oriented nudges, streak-loss threats, guilt copy, ads, leaderboards and social comparison in v1.

---

## 5. UX and visual design system

Follow the provided prototype, not a generic streaming-service layout. The UI should feel calm, private, organized and focused on user agency.

### 5.1 Design tokens

| Token | Value | Use |
|---|---|---|
| `ink` | `#172821` | Primary text, dark surfaces |
| `muted` | `#74827B` | Secondary text |
| `line` | `#E7ECE8` | Borders/dividers |
| `canvas` | `#EEF2EF` | App background |
| `paper` | `#FFFFFF` | Cards and surfaces |
| `green` | `#167A59` | Primary action, progress, active navigation |
| `greenSoft` | `#E6F4ED` | Selected/positive backgrounds |
| `mint` | `#DFF2E8` | Illustrative highlights |
| `lime` | `#D9EF8B` | Rare accent only |
| `amber` | `#F3B64E` | Warning/attention |
| `red` | `#B94A45` | Blocked/error state |
| `blue` | `#4D7590` | Informational state |

- Default theme: light. Support dark theme in a later release unless inexpensive and fully tokenized in v1.
- Use an 8dp spacing rhythm, 16–18dp card radius, clear typography hierarchy and restrained shadows.
- Use native Android status/navigation bars correctly; respect safe areas and system font scaling.
- Use `StyleSheet` with centralized typed tokens for v1. Do not mix multiple styling systems. Use vector icons consistently; no emoji as the only accessible label.
- Build reusable components: `AllowanceCard`, `StatusChip`, `MediaPoster`, `MediaRow`, `EpisodeRow`, `SectionHeader`, `EmptyState`, `InlineError`, `ConfirmSheet`, `ProgressBar`, `XPProgress`, `TimeRemaining`, `LockedActionCard`.

### 5.2 Copy and tone

Use calm, concise, non-judgmental language:

- Good: “Your daily viewing window is complete.”
- Good: “You can resume this episode after 12:00 AM.”
- Good: “This month’s Flex Pass is active until 7:30 PM tomorrow.”
- Avoid: “You failed”, “Addicted”, “You have no self-control”, “You lost your streak”.

The product may help a user reflect on habits but must not diagnose addiction or present itself as treatment.

### 5.3 Accessibility

- Support Android font scaling and screen readers.
- All icon-only actions need accessible labels and roles.
- Maintain readable contrast; do not rely on color alone for lock states.
- Touch targets should generally be at least 48dp.
- Charts need a text summary and accessible labels.
- Player controls must remain discoverable and work with accessibility services.

---

## 6. Technical product architecture

### 6.1 Approved baseline

Use the stable Expo/RN compatibility set available on the project start date. At this PRD date, the reference baseline is **Expo SDK 58, React Native 0.88, React 19.3, TypeScript strict mode**. Confirm against the official Expo SDK compatibility reference before install. Never manually force mismatched Expo package versions.

| Layer | Required choice |
|---|---|
| Framework | Expo SDK 58, React Native 0.88 |
| Language | TypeScript, `strict: true` |
| Navigation | Expo Router |
| Transient UI state | Zustand; never store the authoritative allowance state only in Zustand |
| Database | `expo-sqlite`, versioned SQL migrations, foreign keys enabled |
| Video | First run a native enforcement spike with `expo-video`. If a native watchdog cannot reliably pause the underlying player independently of JS, implement a custom Android Media3/ExoPlayer guarded view through an Expo native module. |
| File access | Expo FileSystem for internal private paths; Kotlin `ContentResolver` streaming copy for Android `content://` URIs |
| Native modules | Kotlin via Expo Modules API/config plugin for SAF, share intents, clock snapshots, boot count and guarded playback |
| Styling | React Native `StyleSheet` + typed design tokens |
| Local notifications | `expo-notifications`, opt-in and requested contextually |
| Secure storage | Android Keystore-backed storage for app-lock secrets; never store raw PIN |
| Biometric | `expo-local-authentication` or native AndroidX BiometricPrompt if required |
| Tests | Jest + domain unit tests, React Native Testing Library, Android instrumentation tests, Maestro or Detox for critical journeys |
| Backend | None in v1 |

Use `npx expo install <package>` for Expo-managed packages, run `npx expo install --check` (or the current SDK-recommended compatibility check), and commit the lockfile. Do not blindly install `latest` versions of React Native/Expo peer packages.

### 6.2 Native playback enforcement is a P0 technical gate

A JavaScript `setInterval`, React effect or screen timer alone is not acceptable as the hard-stop mechanism. JavaScript can be paused or delayed while the native player continues.

Phase 0 must prove the following on a real Android device:

1. Native code observes the actual player state and foreground state.
2. A native elapsed-realtime watchdog enforces the remaining standard allowance.
3. A deliberate JS-thread stall does not let video continue beyond the deadline by more than one second under normal conditions.
4. The player pauses on app background, screen off, reset boundary and Flex Pass expiry.
5. The native module emits events tagged with a session ID and boot count; stale events cannot mutate a new session.

Try `expo-video` first, but only retain it if this gate passes. Otherwise build a small custom Media3 view/module. Record the decision in `docs/architecture/PLAYBACK_DECISION.md`. Do not continue to full playback UI until the gate is proven.

### 6.3 Domain boundaries

Policy logic must be framework-independent TypeScript wherever possible. Native Kotlin supplies trustworthy clock/player/file signals. SQLite is the persistent source of truth. UI components call feature services/repositories; they never write policy tables directly.

Suggested structure:

```text
app/                         # Expo Router routes/layouts
src/
  components/                # Shared accessible UI components
  theme/                     # Tokens, typography and themes
  features/
    onboarding/
    home/
    library/
    importer/
    player/
    allowance/
    flex-pass/
    discipline/
    analytics/
    history/
    settings/
  domain/
    entities/
    services/                # Pure policy, time-window and XP services
    errors/
  data/
    db/                      # SQLite, migrations, transaction helpers
    repositories/
    filesystem/              # Private storage abstraction
  native/
    clock/
    importer/
    share/
    playback/
  state/                     # Zustand UI state only
  utils/
modules/
  reelguard-clock/
  reelguard-importer/
  reelguard-share/
  reelguard-player/           # Only if custom native Media3 path is required
```

### 6.4 Architectural constraints

- No UI component may decide playback eligibility on its own.
- Every playback start/resume passes through a policy service backed by a SQLite transaction.
- A media record is `ready` only after the file copy and integrity checks complete.
- Store relative `storage_key` paths in SQLite, not arbitrary provider URIs as permanent playback paths.
- Stream-copy in native code; never read an entire movie into JavaScript memory.
- Native callbacks must include session ID/boot count and be validated before state mutation.
- Use transactions for allowance, monthly pass activation and XP ledger writes.
- Use idempotency keys for points and window evaluation.
- Avoid background polling. Pause on background; use scheduled local notifications only when the user opts in.
- No video, thumbnail or viewing event is sent to a remote server in v1.

---

## 7. Core data requirements

The complete SQL schema in `SRS_v1.0.md` is the source of truth. The core entities include:

- `app_settings`: configured reset time, saved time zone, pending reset settings and user preferences.
- `media_folders`: local collections/folder hierarchy.
- `media_series`: series metadata.
- `media_seasons`: season number/title belonging to a series.
- `media_items`: movie/episode record, local storage key, file size, SHA-256, duration, metadata, resume position and import status.
- `daily_windows`: persisted boundaries, rule zone, consumed/pending media ID, used milliseconds and evaluation status.
- `playback_sessions`: one viewing session, standard/flex mode and playback totals.
- `playback_segments`: append-oriented active intervals, boot count and monotonic timestamps.
- `flex_passes`: unique `month_key`, activation and expiry UTC timestamps.
- `blocked_attempts`: target media, attempt type, timestamp and reason code.
- `points_ledger`: idempotent XP events.
- `achievement_definitions` / `user_achievements`: reward catalog and unlock events.
- `clock_audit_events`: clock snapshots/anomalies.
- `import_jobs`: queue status, copied bytes and error information.

### 7.1 Key data invariants

- Standard daily usage never exceeds 4,800,000 ms; flex-mode time is not added to this counter.
- The consumed media ID remains a stable snapshot even if the media record is later deleted. Deleting a title must not reset the day’s item slot.
- One `month_key` can exist only once in `flex_passes`.
- A pass creation and month-key reservation happen in one transaction.
- An XP event key is unique so process restart cannot award XP twice.
- Playback segments are closed, append-oriented records; resume creates a new segment.
- A file is never listed as playable while import status is `copying`, `validating`, `failed` or `missing`.

---

## 8. Policy-engine requirements

The engine is deterministic and unit-tested. The pseudocode and full edge cases are in SRS sections 7 and 13. Preserve these rules:

1. Receive a native `ClockSnapshot`: wall UTC ms, `SystemClock.elapsedRealtime()` ms, boot count where available, and current device zone ID.
2. Detect clock integrity anomalies. If reliable time cannot be established, fail closed for new playback and show Clock Review; do not silently reset the allowance.
3. Check active Flex Pass first. If valid, allow flex playback without mutating standard daily state.
4. Otherwise get/create the current daily window using the saved IANA zone and configured reset time.
5. If standard time used is at least 4,800,000 ms, block and log `DAILY_TIME_EXHAUSTED`.
6. If no item is consumed, create a 30-second pending reservation for the requested media ID. Pending is not consumption.
7. Mark the item consumed only after the native player reports actual active playback.
8. If a consumed item exists, only that exact media ID may resume. Any other ID is blocked and logged.
9. Use monotonic elapsed time within the same boot to count active playback. Never compare monotonic values across reboots.
10. Charge only while player-ready, playing, foregrounded, screen interactive and segment active.
11. Pause natively at the exact remaining budget (maximum one-second normal overshoot). Persist at least every 5 seconds and on all lifecycle/state transitions.
12. Flex expiry/reset/background/app lock must pause native playback and close the active segment.

Use reason codes such as `DIFFERENT_ITEM_PENDING`, `DIFFERENT_ITEM_ALREADY_CONSUMED`, `DAILY_TIME_EXHAUSTED`, `CLOCK_REVIEW_REQUIRED`, `DAILY_WINDOW_ENDED`, `PASS_EXPIRED`, `MEDIA_NOT_READY`. Keep user-facing wording human and non-technical.

---

## 9. Import, media organization and storage

### 9.1 Supported import entry points

- Android `ACTION_OPEN_DOCUMENT` for one/multiple files.
- Android `ACTION_OPEN_DOCUMENT_TREE` for a user-selected folder, where provider and Android version permit access.
- Android `ACTION_SEND` / `ACTION_SEND_MULTIPLE` for compatible share-in video URIs.
- File manager “Open with” when it supplies an authorized `content://` URI grant.

Telegram and VidMate are supported only when they expose a completed video via these allowed entry points. Never inspect private directories or bypass their app sandboxes.

### 9.2 Native import pipeline

1. Receive and validate the URI grant.
2. Resolve display name, MIME type and size when available.
3. Check free space before copying.
4. Create an `import_job` and a temporary `.partial` file inside app-private storage.
5. Stream-copy in bounded chunks (1–4 MiB is a starting point) using Kotlin `ContentResolver` streams. Calculate SHA-256 while copying.
6. Report byte progress; allow cancellation; do not block the JS/UI thread.
7. Verify size when provider exposes it; atomically finalize the filename after success.
8. Extract duration/metadata and optional thumbnail from the local copied file.
9. Write media metadata and `ready` status transactionally.
10. On failure/cancel, delete partial output and record the job state. Never delete the source file automatically.

The app should group selected videos into folders/series/seasons, but inferred metadata must be editable. Filename parsing may suggest episode numbers; do not confidently invent a series/season if ambiguous. Ask the user to confirm in the import review step.

### 9.3 Source constraints

- **Telegram/VidMate:** import only completed files exposed by system picker or supported share intent.
- **YouTube:** never create a downloader, scraper, private API or DRM bypass. Only import an ordinary local file the user is authorized to access and use.
- **Other providers:** honor Android URI grants. Explain unsupported/inaccessible providers clearly.

### 9.4 Storage UX

- Store files under app-private internal files directory, e.g. `files/media/<media-id>.<ext>`.
- Store relative storage keys in DB. Resolve through a storage service.
- Show size estimate and available space before import.
- Explain that Android app uninstall or clearing app data removes ReelGuard private copies and local history.
- Original downloads remain untouched.

---

## 10. Functional requirements and priorities

### P0 — must work before an MVP can be called functional

- Onboarding and local settings persistence.
- Home allowance state.
- Local SQLite database/migrations.
- File picker/share import and verified private file copy.
- Movie, series, season and episode library organization.
- In-app player with resumable position.
- Native foreground-only playback enforcement.
- Fixed daily reset, one-item policy and 80-minute cap.
- Monthly Flex Pass eligibility, activation and exact expiry.
- Blocked-attempt logging and clear lock states.
- Clock anomaly handling and recovery after process death/reboot to documented limitations.

### P1 — complete v1 product experience

- Search, filtering, sorting, favorites and metadata edit.
- Folder detail, History, Rank, Stats, Blocked Attempts.
- XP ledger, ranks, streaks and achievements.
- Storage management, notifications, privacy/app-lock preferences, help/about.
- Full loading, empty, permission-denied, unsupported media and import-error UX.

### P2 — do not delay v1 for these

- Subtitle import (SRT/VTT).
- User-initiated export of selected files.
- Optional cloud backup/sync (separate product/security design required; never upload media by default).
- Additional platforms, accounts, social features, streaming catalog or recommendations.

---

## 11. Non-functional and quality requirements

- **Offline:** core app works with airplane mode on.
- **Enforcement:** hard-stop is native; maximum one-second overshoot in normal operation.
- **Reliability:** app restart and reboot must not grant a duplicate title or additional time. Clock uncertainty must be surfaced.
- **Import:** memory use stays bounded; very large files stream-copy; partial failures clean up.
- **Performance:** aim for cold start under 3 seconds on a representative mid-range phone and first library render under 500ms for 1,000 records on representative hardware. Avoid main-thread file I/O.
- **Accessibility:** font scaling, labels, contrast, touch targets and meaningful chart text summaries.
- **Privacy:** no account, ad SDK, analytics SDK, location, contact, screen capture, unrelated app usage collection or remote video upload.
- **Security:** app-private storage, parameterized SQL, narrow URI grants, Keystore for secrets, no raw PIN in DB/logs.
- **Battery:** no continuous background polling; playback pauses on background.
- **Maintainability:** isolated domain services, versioned migrations, strict TypeScript, tests for rule boundaries.

---

## 12. Delivery plan and Antigravity work sequence

Antigravity must work in small, verifiable phases. Do not attempt to implement the full product in one giant generation.

### Phase 0 — Technical proof / architecture gate

**Goal:** retire the two biggest risks before building the full UI.

Tasks:
1. Inspect the existing workspace and report its state. Do not overwrite a repository or project without checking it first.
2. Confirm current SDK compatibility from official Expo docs; create or adapt an Expo SDK 58 / RN 0.88 / React 19.3 TypeScript project only if the workspace requires it.
3. Build and launch a minimal Android development build on a physical device.
4. Prototype Android SAF file selection and a native Kotlin streamed copy from a `content://` URI to private app storage.
5. Prototype native clock snapshot bridge (wall time, elapsed realtime, boot count if accessible, IANA zone).
6. Test a guarded video player. First evaluate `expo-video`; deliberately stall/block JS and verify that native guard still pauses playback. If not, document and implement the Media3 guarded-view path.
7. Write `docs/architecture/DECISIONS.md` and `docs/architecture/PLAYBACK_DECISION.md`.

**Exit criteria:** physical-device build works; a selected test video is copied privately; native clock snapshot is tested; native hard-stop passes JS-stall test. Do not proceed to full player implementation if the gate fails.

### Phase 1 — Project foundation and design system

- Expo Router layouts and five-tab navigation.
- Color/spacing/typography tokens matching the prototype.
- Shared components and responsive Android layouts.
- SQLite bootstrap, foreign keys, migration runner and repository interfaces.
- Onboarding and Settings persistence.
- Add lint, format, type-check and test scripts.

### Phase 2 — Library and import

- Android picker, share receive and folder picker where permitted.
- Streaming import queue, progress, cancellation, checksum and duplicate handling.
- Folder/series/season/media CRUD.
- Import review, folder, series, season and movie details.
- Home and Library empty/populated states.

### Phase 3 — Allowance engine and guarded playback

- Pure fixed-window calculation with DST and saved-zone test cases.
- Clock integrity monitor and audit log.
- Transactional start eligibility and 30-second pending reservation.
- Native playback session/segment events and native watchdog.
- Pause on lifecycle, reset, screen-off, app lock and 80-minute boundary.
- Save resume position and recover state after force-stop/restart/reboot.
- Lock explanations, blocked attempts and in-player remaining-time display.

### Phase 4 — Flex Pass, discipline and insights

- Monthly pass month-key transaction and exactly 24-hour expiry.
- Pass overview/confirmation/active/expired states.
- Idempotent XP ledger, rank thresholds, streaks and achievements.
- History, Blocked Attempts and Stats.
- Optional local notifications, opt-in.

### Phase 5 — Hardening and release candidate

- Test DST, time-zone travel, reset setting changes, device clock changes and reboot.
- Test low storage, duplicate file, provider URI failure, cancellation and large files.
- Test on at least two physical Android devices.
- Accessibility and screen-size pass.
- Offline regression test and release build.
- Document limitations and uninstall/data-loss warning.

### Agent execution protocol

For every phase:
1. State the phase goal and files likely to change.
2. Inspect existing code before editing.
3. Make the smallest coherent implementation.
4. Run relevant tests, lint, type-check and Android build checks available in the environment.
5. Fix failures introduced by the change. Do not hide failures or claim tests passed if they were not run.
6. Update README/decision docs and a `docs/implementation/STATUS.md` checklist.
7. Report implemented work, commands run, test results, known gaps and the next smallest task.

Do not ask the user to re-answer decisions already locked in this PRD. For genuinely unresolved implementation choices, inspect compatibility and choose the simplest safe option; record the decision.

---

## 13. Test strategy and release acceptance

The detailed Acceptance Test table is in `SRS_v1.0.md`. At minimum, implement tests for:

### Policy engine

- First playback consumes only after native playback begins.
- A different item blocks even when time remains.
- Same item can resume; paused time does not count.
- 80-minute cap stops exactly and never exceeds by more than one second under normal conditions.
- Episode completion before 80 minutes does not unlock a second item.
- Fixed reset opens a new window and pauses active playback.
- Reset setting change is staged and does not grant an immediate extra window.
- Time-zone travel does not silently change the saved rule zone.
- DST gap/overlap rules produce deterministic boundaries.
- Flex Pass bypasses both rules, leaves standard state untouched and expires after exactly 24 hours.
- Only one activation per calendar month; no stacking.
- XP and streak events are idempotent; blocked attempts do not award XP or penalties.
- Clock anomalies fail closed and are visible.

### Import and library

- Import one/multiple videos via picker and share intent.
- Successful import produces an app-private copy with correct hash/size and ready state.
- Original source remains untouched.
- Cancelled, invalid, duplicate, low-storage or inaccessible files never become playable partial records.
- Series → seasons → episodes sorting and metadata edits persist after restart.

### Native playback

- Native watchdog stops player while JS is intentionally stalled.
- App background, screen-off, reset, app lock and pass expiry pause playback.
- Force-stop/relaunch recovers correct time budget and position.
- Native stale events from an old session cannot alter a new session.

### Release exit gate

- All P0 tests pass on at least two physical Android devices.
- Native watchdog JS-stall test has evidence and a passing result.
- No P0 or data-corruption defects remain.
- DB migrations work from a clean install and previous version.
- App works offline.
- Privacy and limitation text is visible in onboarding and Help/About.

---

## 14. Product risks and safeguards

| Risk | Safeguard |
|---|---|
| JS thread stall lets player continue | Native watchdog/Media3 gate before full player work |
| Device clock is manipulated | Monotonic time within boot, clock audit, fail-closed review state; disclose offline boundary |
| Device reboots during session | Frequent checkpoints, boot count, no monotonic comparison across boots, conservative recovery |
| Telegram/VidMate provider does not expose file | Support picker/share only; explain limitations; never inspect private app storage |
| Large import exhausts memory/storage | Native streaming copy, preflight, temporary files and cleanup |
| Codec unsupported | Clear media error state; no daily item consumed before active playback |
| App uninstall/data clear removes media | Clear disclosure and user-initiated export as a later enhancement |
| User watches elsewhere | Honest product boundary; no false device-wide blocking claim |
| Gamification incentivizes compulsive attempts | Blocked attempts receive no XP and no automatic penalty; no leaderboards or shame copy |

---

## 15. Definition of done

A feature is complete only when:

1. Its acceptance criteria pass on a physical Android device when native behavior is involved.
2. Loading, empty, success, error and permission states are designed where relevant.
3. DB changes have forward migrations and recovery considerations.
4. Policy changes have deterministic tests for boundaries and failure cases.
5. User media and viewing history stay local.
6. Accessibility labels and font scaling are verified for essential actions.
7. It works offline unless explicitly marked as an optional future online capability.
8. Documentation and implementation status are updated.

ReelGuard v1 is complete only when all P0 requirements pass, the native playback hard-stop gate passes, no critical import/data-integrity defects remain, and the product limitations are visible to users.

---

## 16. Official implementation references

Verify these links again when starting development:

- Expo SDK 58 release: <https://expo.dev/changelog/sdk-58>
- Expo SDK compatibility matrix: <https://docs.expo.dev/versions/latest/>
- Expo Video SDK 58: <https://docs.expo.dev/versions/v58.0.0/sdk/video/>
- Expo SQLite SDK 58: <https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/>
- Antigravity workspace rules: <https://antigravity.google/docs/rules/>
- Android Storage Access Framework: <https://developer.android.com/guide/topics/providers/document-provider>
- Android app-specific storage: <https://developer.android.com/training/data-storage/app-specific>
- Android Media3: <https://developer.android.com/media/media3>

