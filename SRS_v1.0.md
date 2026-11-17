---
title: "ReelGuard — Software Requirements Specification"
subtitle: "Android-first offline media library and intentional viewing control"
author: "Product & Engineering Specification"
date: "17 November 2026"
subject: "Implementation-ready requirements baseline, version 1.0"
lang: en-US
---

\newpage

# Contents

1. Document control and revision history
2. Executive summary
3. Product goals, scope and boundaries
4. Final product decisions and business rules
5. User roles and primary journeys
6. Functional requirements
7. Complete screen inventory
8. Core allowance and playback algorithm
9. Technical architecture
10. Database design
11. Media import, storage and supported-source behavior
12. Non-functional requirements
13. Permissions and Android platform behavior
14. Error handling and edge cases
15. Acceptance criteria and test plan
16. Development plan and implementation tasks
17. Suggested delivery order and team ownership
18. Security, privacy and responsible-use requirements
19. Risks and mitigations
20. Definition of done
21. Official technical references

\newpage

# Document control

| Field | Value |
|---|---|
| Product | ReelGuard |
| Document | Software Requirements Specification (SRS) |
| Version | 1.0 — Approved baseline |
| Status | Requirements finalized for implementation |
| Date | 17 November 2026 |
| Target platform | Android only for v1 |
| Product model | Offline-first, single-device, no account required |
| Primary user | A person who wants to limit recreational movie and series viewing |

## Revision history

| Version | Date | Change |
|---|---|---|
| 0.1 | 17 Nov 2026 | Initial product concept and viewing rules |
| 1.0 | 17 Nov 2026 | Finalized Android, fixed reset, 24-hour monthly Flex Pass, private-copy storage, algorithm, schema, screens, tests and delivery plan |

## Approval assumptions

This document is the implementation baseline. Any change to a rule marked **LOCKED** requires an explicit product decision and a corresponding rules-version migration. UI wording, layout and non-functional implementation details may be refined without changing the product rules.

# 1. Executive summary

ReelGuard is an Android application that combines a private, offline media library with a strict personal viewing allowance. Users import video files they are entitled to use, organize movies and TV episodes, and play them only inside ReelGuard. The app enforces a fixed daily reset, permits one movie or one episode per daily window, and allows a maximum of 80 minutes of actual playback during that window. A single 24-hour Flex Pass may be activated per calendar month; it temporarily bypasses both daily restrictions.

ReelGuard also records blocked playback requests, viewing sessions, compliant days, streaks, achievements and discipline points. These measures are intended to provide feedback and support self-control; they are not a clinical diagnosis or a device-wide monitoring system.

**Product promise:** Enjoy entertainment intentionally, without allowing it to take over the day.

# 2. Product goals, scope and boundaries

## 2.1 Goals

1. Provide a reliable local library for movies and series, including folders, seasons and episodes.
2. Import selected videos from Android's document picker, shared files and compatible providers such as Telegram or VidMate when those providers expose a readable file URI.
3. Copy imported files into ReelGuard's app-private storage so playback is controlled by ReelGuard rather than by the original file provider.
4. Enforce one content item and 80 minutes of actual playback per fixed daily window.
5. Allow one 24-hour monthly Flex Pass that temporarily removes both restrictions.
6. Count blocked attempts and show understandable behavioral analytics.
7. Reward consistent adherence without rewarding repeated attempts to bypass restrictions.
8. Work without an internet connection for all core functions.

## 2.2 In scope for v1

- Android phone form factor.
- Single local user profile; no sign-in or backend required.
- Local SQLite database and private media storage.
- Import one or many files through Android system pickers and supported share intents.
- Optional folder-tree import where Android/provider permissions allow it.
- Movies, series, seasons and episodes.
- Local metadata editing, favorites, search, sorting and playback position.
- In-app video playback with playback-time enforcement.
- Fixed daily reset time, initially 12:00 AM in the device time zone captured during setup.
- One 24-hour Flex Pass per calendar month.
- Attempt history, XP, ranks, streaks, achievements and reports.
- Optional local notification reminders.
- Optional app PIN/biometric gate as a privacy convenience.

## 2.3 Explicitly out of scope for v1

- iOS, web, desktop or Android TV clients.
- Streaming catalog, subscriptions, recommendations or public social features.
- Downloading or ripping videos from YouTube or other protected streaming services.
- Circumventing DRM, paywalls, app sandboxes or provider access controls.
- Monitoring or blocking every other app on the Android device.
- Guaranteed prevention of uninstall, app-data clearing, rooted-device tampering, OS clock manipulation after reboot, or playing another copy outside ReelGuard.
- Cloud account, multi-device synchronization or uploading video files.
- Clinical addiction diagnosis, therapy or medical claims.

## 2.4 Product limitations that must be communicated

ReelGuard can enforce its restrictions for media imported into and played through ReelGuard. It cannot guarantee that the user will not watch another copy in YouTube, a browser, Telegram, another video player or another device. Android does not provide an ordinary app with unrestricted authority to control every other app. The product must not claim to be a device-wide blocker.

Copying a file into app-private storage makes casual external access harder, but app-private files are removed when the app is uninstalled. The app must warn users before uninstalling or clearing app data and should offer a deliberate export option in a future release.

# 3. Final product decisions and business rules

## 3.1 Locked decisions

| Decision | Final requirement |
|---|---|
| Platform | Android-first; v1 is Android only |
| Daily reset | Fixed local clock time, not a rolling 24-hour interval |
| Default reset | 00:00 / 12:00 AM |
| Reset time setting | User can choose a different fixed time in Settings |
| Time zone | Capture the device's IANA time-zone ID during setup; retain it as the rule zone until the user explicitly changes it |
| Daily playback cap | 80 minutes (4,800 seconds) of actual foreground playback |
| Daily content cap | One movie OR one episode per daily window |
| Resuming | Same media item may resume while its daily window remains active and time remains |
| Monthly Flex Pass | One activation per calendar month |
| Flex Pass duration | Exactly 24 hours from activation |
| Flex Pass effect | Temporarily removes both the one-item and 80-minute restrictions |
| Storage | Copy imported files into ReelGuard's private app-specific internal storage |
| Connectivity | No internet required for the core app |

## 3.2 Definitions

- **Media item:** One movie file or one episode file. A series is a container, not a media item.
- **Daily window:** The interval beginning at the configured reset time on a local calendar date and ending at the next occurrence of that reset time in the saved time zone.
- **Consumed item:** The media item whose first successful playback has started in the current daily window.
- **Actual playback time:** Wall-clock time during which the video is actively playing in the foreground. Paused, buffering, loading, stopped and background time do not count.
- **Blocked attempt:** A user action to start or resume playback that the policy engine rejects.
- **Flex Pass:** A 24-hour exception that bypasses both daily restrictions.
- **Compliant daily window:** A completed standard daily window for which ReelGuard's local policy engine remained active and no integrity anomaly prevented reliable evaluation. This describes in-app compliance only; it does not prove the user avoided watching elsewhere.

## 3.3 Daily allowance rules — LOCKED

1. At the configured reset time, a new daily window begins.
2. The user may play only one unique media item in that window: one movie or one episode.
3. The first successful transition to actual playback consumes the item allowance. Opening a detail screen or player, previewing metadata, or failing to start playback does not consume it.
4. The user may pause and resume that same item any number of times while the daily window is active and the 80-minute budget has not been exhausted.
5. A different media item is blocked after the consumed item has started, even if fewer than 80 minutes were used.
6. Actual playback time is accumulated across all segments in the daily window. It is capped at 4,800,000 milliseconds.
7. Paused time, buffering, seeking while not playing, player loading, background playback and picture-in-picture are not allowed to accrue viewing time. Background playback and picture-in-picture are disabled in v1.
8. At 80 minutes, ReelGuard pauses playback, saves progress, closes the active segment and blocks further playback until the next daily window or an active Flex Pass.
9. If an episode/movie ends before 80 minutes, the one-item allowance remains consumed. Unused minutes do not permit another item.
10. At the fixed reset boundary, any active playback is paused. The previous day's unused minutes do not roll over.
11. A daily window's consumed item is scoped to that window; it does not carry to the next daily window.

## 3.4 Fixed reset configuration rules

- Initial value: 00:00.
- The reset zone is stored as an IANA time-zone identifier, not only a UTC offset.
- A user change to the reset time or zone is staged and takes effect only after the current window closes at its already-established boundary. That instant opens a transition window; the next boundary is the first occurrence of the newly configured reset time after that instant. This may create one shorter or longer transition window, but never an immediate second allowance.
- The app calculates calendar boundaries in the saved zone. On time zones with daylight-saving transitions, if the configured local time does not exist on a date, use the first valid local instant after the gap; if it occurs twice, use the first occurrence. Persist the resolved UTC boundary for auditability.
- The time-zone setting is not silently changed when the user travels. The UI explains that the rule zone is fixed until the user deliberately changes it.
- A reset boundary always pauses an active player before a new daily window becomes usable.

## 3.5 Monthly Flex Pass rules — LOCKED

1. A user may activate at most one Flex Pass per calendar month, determined using the saved rule time zone at activation.
2. A Flex Pass lasts exactly 24 hours from its activation instant.
3. While active, the user may play multiple items and is not subject to the 80-minute cap.
4. Playback during a Flex Pass does not consume or clear the standard daily window's pre-existing consumed-item or time state.
5. A daily window that begins while a Flex Pass is active still receives its normal fresh daily state, but it remains bypassed until the pass expires.
6. When the pass expires, playback is paused and normal rules are immediately re-evaluated against the current daily window. If the current window has an unused item allowance, the user can start one item with up to 80 minutes. If it was already consumed before or outside the pass, that prior state remains in force.
7. An active pass cannot be stacked with another pass. If a pass activated late in a month overlaps the next month, the next month's pass may be activated only after the active pass expires; the new activation is charged to the new calendar month.
8. Flex Pass activation requires a confirmation screen that states the exact start and expiry time and warns that the month's pass will be consumed.
9. The user cannot cancel an activated pass or recover the monthly entitlement.

## 3.6 Ranking rules

- Award 10 XP once when a standard daily window closes and qualifies as compliant.
- Award streak milestone bonuses: 3 consecutive compliant windows: +5 XP; 7: +15 XP; 30: +50 XP. Each milestone is awarded once per streak occurrence.
- Flex-Pass-overlapped windows are marked as **planned exception**. They produce no daily XP and do not break an existing streak.
- Blocked attempts are logged and displayed, but earn **zero XP** and cause no automatic XP penalty. This avoids incentivizing repeated attempts or shaming the user.
- Clock-integrity-anomaly windows are excluded from XP and streak evaluation until resolved.
- Rank thresholds: Beginner 0–99 XP; Focused 100–249; Disciplined 250–499; Consistent 500–899; Master 900+.
- XP is an encouragement metric, not proof of behavior outside ReelGuard. Analytics must label attempt counts as **in-app blocked attempts**.

# 4. User roles and primary journeys

## 4.1 User role

There is one role in v1: **Local Owner**. The owner manages the library, imports content, watches permitted content, configures the reset time, uses the monthly Flex Pass and reviews progress.

## 4.2 Primary journeys

### Journey A — First launch

1. User sees the ReelGuard purpose and clear limitations.
2. User chooses or accepts the default reset time (12:00 AM).
3. App captures and displays the current device time zone.
4. User reviews the 80-minute / one-item daily rules and Flex Pass policy.
5. User lands on the empty Home screen and can import media.
6. No broad storage permission is requested; file access is initiated through Android's system picker/share flow when the user chooses Import.

### Journey B — Import and organize a series

1. User taps Import.
2. User chooses Files, Select Folder, or a supported share-in action.
3. Android returns one or more content URIs.
4. ReelGuard validates file type and access, checks free space and detects duplicates by SHA-256.
5. ReelGuard copies each file as a stream into private app storage, reports progress and calculates metadata.
6. User confirms or edits title, content type, series, season and episode number.
7. Item appears in the library. Original source file is left untouched.

### Journey C — Watch a permitted item

1. User opens a movie/episode detail page and taps Play.
2. Policy engine checks clock integrity, active pass, current daily window, consumed item and remaining time.
3. If allowed, player loads the file. The daily item is reserved while playback startup is pending.
4. The item becomes consumed only after the player successfully enters actual playback.
5. Timer counts foreground active playback using a monotonic clock.
6. Pause/resume updates playback segments without charging paused time.
7. At 80 minutes or daily reset, playback is automatically paused and the user receives a clear explanation.

### Journey D — Try to open another item after using the daily item

1. User taps another movie or episode.
2. ReelGuard blocks the attempt before playback starts.
3. A blocked-attempt event is saved with the reason and timestamp.
4. Lock screen shows when the next reset occurs and which item is permitted to resume, if applicable.

### Journey E — Use the monthly Flex Pass

1. User opens the pass page.
2. App verifies no active pass and no pass already activated in the current calendar month.
3. Confirmation shows exact 24-hour period and monthly-use warning.
4. User confirms; transaction creates the monthly pass and marks its month key as used.
5. During the pass, both daily constraints are bypassed.
6. At expiry, player is paused and normal daily state is evaluated.

# 5. Functional requirements

Priority definitions: **P0** = release-blocking; **P1** = required for v1; **P2** = desirable enhancement.

| ID | Priority | Requirement | Acceptance summary |
|---|---|---|---|
| FR-001 | P0 | Android application | Installs and runs on supported Android versions; v1 has no iOS target. |
| FR-002 | P0 | First-run setup | Explains the product, rules, reset time and limits; saves settings locally. |
| FR-003 | P0 | Local library | Lists movies and series; supports empty, loading and error states. |
| FR-004 | P0 | File import | Imports one/many files from system picker and compatible share intents. |
| FR-005 | P0 | Private copy | Copies source media into app-private internal storage; never deletes original automatically. |
| FR-006 | P1 | Folder import | Imports permitted video files under a user-selected directory where provider/Android restrictions allow. |
| FR-007 | P0 | Series organization | Supports series → seasons → episodes; standalone movies are also supported. |
| FR-008 | P1 | Metadata editing | User can edit title, content type, series, season, episode number and artwork. |
| FR-009 | P0 | In-app player | Plays locally imported supported videos; saves resume position. |
| FR-010 | P0 | Foreground-only playback | Pauses when app loses foreground; disables background audio/video and PiP. |
| FR-011 | P0 | Actual playback accounting | Counts only active playback time, not paused/buffering/loading/background time. |
| FR-012 | P0 | One-item restriction | Allows one unique media item per daily window; blocks all different items after first playback. |
| FR-013 | P0 | 80-minute restriction | Pauses at 4,800,000 ms actual playback in a standard daily window. |
| FR-014 | P0 | Fixed reset | Starts new daily window at configured local clock time and saved time zone. |
| FR-015 | P0 | Same-item resume | Allows resume of consumed media ID only while daily window and time budget remain. |
| FR-016 | P0 | Flex Pass | One pass/calendar month; exact 24-hour duration; bypasses both restrictions. |
| FR-017 | P0 | Attempt tracking | Logs blocked new-item and resume requests with reason and timestamp. |
| FR-018 | P1 | Rank and XP | Awards XP for compliant windows and streak milestones; never awards XP for blocked attempts. |
| FR-019 | P1 | Analytics | Shows viewing minutes, compliant days, pass use and in-app blocked attempts. |
| FR-020 | P1 | History | Lists sessions and blocked attempts by date; supports filtering. |
| FR-021 | P1 | Notifications | Optional local reminders for next availability, pass expiry and user-configured reminders. |
| FR-022 | P1 | Storage management | Shows library size, remaining free space, failed imports and delete actions. |
| FR-023 | P1 | Settings | Reset time, rule time zone, notification preferences, theme and app lock options. |
| FR-024 | P1 | Clock integrity | Detects backwards/forward wall-clock changes within a boot session and marks uncertain windows. |
| FR-025 | P1 | Data integrity | Transactions and recovery keep allowance, pass and playback state consistent after crashes/restarts. |
| FR-026 | P2 | Subtitle import | Optionally import and select local SRT/VTT subtitle files. |
| FR-027 | P2 | Export | User-initiated export of selected library files with a warning that exported copies are outside ReelGuard control. |

# 6. Complete screen inventory

Bottom navigation has five tabs: **Home**, **Library**, **Rank**, **Stats**, **Settings**. History, detail, import and player screens are pushed routes or modal flows.

| # | Screen / route | Purpose and key elements | Main actions / states |
|---:|---|---|---|
| 1 | Welcome — `/(onboarding)/welcome` | Brand, value proposition, honest limits and privacy summary | Continue; accessible before any permission request |
| 2 | Rule setup — `/(onboarding)/rules` | 80 minutes, one item, fixed reset, Flex Pass explanation | Accept default or select reset time |
| 3 | Time-zone confirmation — `/(onboarding)/timezone` | Device time zone, saved rule zone and travel behavior | Confirm; show mismatch warning if device zone differs later |
| 4 | Home — `/(tabs)/index` | Allowance state, remaining minutes, next reset, current permitted item, quick import, rank summary | Play permitted item; import; view pass; view history |
| 5 | Library — `/(tabs)/library` | Search, Movies/Series filters, folders, sort, import button | Open folder, movie, series or import |
| 6 | Folder detail — `/library/folder/[id]` | Items in selected imported folder/collection | Sort, rename collection, open item |
| 7 | Series detail — `/library/series/[id]` | Poster, series metadata, season list and progress | Open season; edit metadata |
| 8 | Season detail — `/library/season/[id]` | Ordered episode list, watched/resume state | Open episode; play only if permitted |
| 9 | Movie detail — `/library/movie/[id]` | Artwork, title, duration, file info, resume position and eligibility | Play, edit metadata, favorite, delete |
| 10 | Import hub — `/import` | Files, Select Folder, Share instructions and supported source notes | Launch Android picker or show share help |
| 11 | System picker — Android native | User selects one/many files or a folder | Return content URI permissions; cancel safely |
| 12 | Import review — `/import/review` | Selected file list, detected title/type, duplicates, storage estimate | Confirm import; edit metadata; skip invalid files |
| 13 | Import progress — `/import/progress` | Current file, byte progress, queue and errors | Cancel current/queue; retry failed item |
| 14 | Player — `/player/[mediaId]` | Video surface, controls, remaining time, title and lock status | Play/pause/seek; system back triggers safe pause |
| 15 | Playback lock — modal/screen | Human-readable reason: different item, 80 minutes used, reset boundary or clock review | Return to library; view next reset; resume eligible item |
| 16 | Flex Pass — `/pass` | Availability this month, activation date/time and history | Review rules; open confirmation |
| 17 | Flex Pass confirmation — modal | Irreversible monthly-use warning and exact expiry | Confirm or cancel |
| 18 | History — `/history` | Daily calendar, playback sessions, pass days and compliant windows | Filter day/month; open event detail |
| 19 | Rank — `/(tabs)/rank` | Current rank, XP, progress to next rank, streak and achievements | View achievement criteria |
| 20 | Stats — `/(tabs)/stats` | Daily/weekly/monthly playback, item count, blocked attempts and trends | Change reporting period |
| 21 | Blocked attempts — `/history/blocked` | Timestamp, requested item and reason for each in-app blocked action | Filter and inspect; no XP reward control |
| 22 | Settings — `/(tabs)/settings` | Rule settings, storage, notifications, privacy, app lock and about | Navigate to settings subpages |
| 23 | Viewing rules — `/settings/rules` | 80-minute fixed policy, reset time and saved time zone | Change reset time/zone; applies next boundary only |
| 24 | Storage — `/settings/storage` | Used space, available device storage, media list and integrity | Delete selected imported copy; rescan; export (P2) |
| 25 | Notifications — `/settings/notifications` | Permission status and reminder toggles | Request permission after explanation; configure reminders |
| 26 | Privacy and app lock — `/settings/privacy` | Local-data explanation, optional PIN/biometric gate, data reset warning | Enable/disable lock; export/delete data with confirmation |
| 27 | Help and about — `/settings/about` | Version, supported formats, known limitations and contact/report issue | Open local help; copy diagnostic summary |

## 6.1 Global UI requirements

- Always show whether today's allowance is **Available**, **In progress**, **Used**, **Time exhausted**, **Flex Pass active** or **Clock review required**.
- Every locked state must explain the precise reason and the next eligible time when determinable.
- Do not use shame-oriented wording. Prefer neutral language such as “Your daily viewing window is complete.”
- The player must display remaining time during standard playback. A warning may appear at 5 minutes and 1 minute remaining, without delaying the hard stop.
- Every import must show progress and recoverable errors. A failed or cancelled copy must not create a playable library item.

# 7. Core allowance and playback algorithm

## 7.1 Source of truth

The policy engine is a domain service, not UI state. Every start/resume request must pass through it. The engine reads and writes allowance state inside a SQLite transaction. UI components must not independently decide whether playback is allowed.

Use a native Android clock bridge that returns:

```ts
type ClockSnapshot = {
  wallUtcMs: number;          // System.currentTimeMillis()
  elapsedRealtimeMs: number; // SystemClock.elapsedRealtime(), includes deep sleep
  bootCount: number;          // Settings.Global.BOOT_COUNT where available
  timeZoneId: string;         // IANA zone from Android runtime
};
```

`elapsedRealtime` is used for measuring intervals within the same boot. Wall-clock time plus the saved IANA zone is used to calculate calendar reset boundaries. A monotonic timestamp must never be compared across different boot counts.

## 7.2 Daily-window calculation

Inputs: `nowUtc`, configured `resetMinuteOfDay`, saved `timeZoneId`.

1. Convert `nowUtc` to local date/time in the saved time zone.
2. Find the most recent occurrence of the configured reset time at or before now.
3. Find the next occurrence on the following local calendar date.
4. Resolve DST gaps/overlaps using the rules in Section 3.4.
5. Return `[windowStartUtc, windowEndUtc)` and the local date key.
6. Persist the resolved UTC boundary and time-zone ID when creating a window.

Changing reset settings is staged as `pending_reset_minute` / `pending_time_zone_id`; apply only when the current persisted window closes. Do not recalculate an active window in a way that grants a second allowance.

## 7.3 Playback eligibility decision

The following pseudocode is normative. Production code may use different structure but must preserve behavior and transaction guarantees.

```text
function requestPlayback(mediaId, now):
    assert media item exists and importStatus == READY
    if clockGuard.isBlocked():
        logBlocked(mediaId, CLOCK_REVIEW_REQUIRED)
        return BLOCKED(CLOCK_REVIEW_REQUIRED)

    pass = findActiveFlexPass(now.wallUtcMs)
    if pass exists:
        return ALLOWED(mode=FLEX, dailyStateUnchanged=true)

    window = getOrCreateCurrentDailyWindow(now)
    if window.pendingMediaId is not null and
       now.wallUtcMs >= window.pendingReservationExpiresAtUtcMs:
        transaction:
            clear window.pendingMediaId and pendingReservationExpiresAtUtcMs

    if window.usedPlaybackMs >= 4_800_000:
        logBlocked(mediaId, DAILY_TIME_EXHAUSTED)
        return BLOCKED(DAILY_TIME_EXHAUSTED)

    if window.consumedMediaId is null:
        if window.pendingMediaId is null:
            transaction:
                set window.pendingMediaId = mediaId
                set pendingReservationExpiresAt = now + 30 seconds
            return ALLOWED_PENDING_START(mode=STANDARD)
        if window.pendingMediaId == mediaId:
            return ALLOWED_PENDING_START(mode=STANDARD)
        logBlocked(mediaId, DIFFERENT_ITEM_PENDING)
        return BLOCKED(DIFFERENT_ITEM_PENDING)

    if window.consumedMediaId == mediaId:
        return ALLOWED(mode=STANDARD)

    logBlocked(mediaId, DIFFERENT_ITEM_ALREADY_CONSUMED)
    return BLOCKED(DIFFERENT_ITEM_ALREADY_CONSUMED)
```

When the player confirms it has entered active playback:

```text
function onPlaybackBecameActive(mediaId, mode, clock):
    transaction:
        if mode == STANDARD:
            window = currentDailyWindow()
            if window.consumedMediaId is null:
                require window.pendingMediaId == mediaId
                set window.consumedMediaId = mediaId
                clear window.pendingMediaId and reservation expiry
            else:
                require window.consumedMediaId == mediaId
        create playback segment with mediaId, mode, bootCount,
               lastElapsedRealtime = clock.elapsedRealtimeMs
        set player session active
```

The 30-second pending reservation is not consumption. If playback fails to start or the user cancels before active playback, clear the reservation. This prevents a file-loading failure from consuming the daily item allowance.

## 7.4 Actual playback accounting

- Count active playback using `SystemClock.elapsedRealtime()` deltas while all of these are true: player is ready, player is playing, app is foregrounded, screen is interactive and the current segment is active.
- Do not use the video file's `currentTime` delta as the viewing-time budget. Seeking, variable playback speed and buffering make media time different from elapsed viewing time.
- Treat player time-update events as checkpoints/health signals, not the sole authority for the allowance timer.
- The native playback guard should check the deadline at least once per second and pause natively at the exact remaining budget; no more than 1 second of timer overshoot is acceptable in normal operation.
- Persist accumulated time at least every 5 seconds and on pause, backgrounding, seek completion, player error, reset boundary and application shutdown.
- Clamp each segment's charged elapsed time to the remaining budget. Never let a delayed callback push a standard window beyond 4,800,000 ms.
- On pause, close the segment and persist the resume position. A paused interval must not be charged.
- On app background, lock, screen-off or PiP request, pause immediately and close the segment.
- Seeking forward does not consume extra allowance; active time continues to count. Seeking backward also does not refund time.

**Native enforcement spike (P0):** Before committing to the final player implementation, prove that the 80-minute deadline can pause the underlying Android player even if the JavaScript thread stalls. Prefer a native Media3/ExoPlayer-backed guarded view or a verified native control hook around the chosen `expo-video` player. If `expo-video` cannot be paused by the native guard reliably, use a small custom Expo native module / guarded Media3 view rather than shipping a JS-only timer.

## 7.5 Reset-boundary behavior

At `windowEndUtc`:

1. Pause the player and close the active segment.
2. Persist the old daily window as closed.
3. Evaluate old-window compliance and XP exactly once, unless it was a planned Flex Pass exception or clock-integrity anomaly.
4. Create or load the new daily window with zero used time and no consumed item.
5. Apply any pending reset-time/time-zone changes.
6. Update Home and notification scheduling.

If the app is not running at the boundary, perform these steps lazily on next launch before any playback request. Never grant an allowance based only on a stale UI countdown.

## 7.6 Flex Pass activation and expiry

```text
function activateFlexPass(now):
    zone = savedRuleTimeZone
    monthKey = formatLocalYearMonth(now.wallUtcMs, zone)
    transaction:
        if an active pass exists: reject ACTIVE_PASS_EXISTS
        if a pass with monthKey exists: reject MONTH_ALREADY_USED
        create pass(monthKey, activatedAt=now.wallUtcMs,
                    expiresAt=now.wallUtcMs + 86_400_000,
                    zoneSnapshot=zone)
    return pass
```

During a pass, player sessions are tagged `FLEX` and do not update the standard daily window's consumed item or 80-minute counter. At exact expiry, pause any active player, close the FLEX segment and immediately call the standard eligibility evaluator. The pass remains in history permanently.

## 7.7 Clock integrity and offline limitations

- Within the same boot, compare wall-clock delta with `elapsedRealtime` delta. If they diverge by more than a configurable tolerance (default 120 seconds), record a clock anomaly and stop new playback until the user reviews it.
- Detect backwards time movement and large forward jumps; record the before/after snapshots in `clock_audit_events`.
- On reboot, `elapsedRealtime` resets. Never compare it to a prior boot's monotonic value. Use boot count to identify the transition and use the wall clock only with an explicit integrity caveat.
- Because v1 works offline, it cannot obtain a cryptographically trusted wall clock after a reboot. A user with control of the device can manipulate time, uninstall the app or clear its data. This is a documented limitation, not something the app may claim to prevent completely.
- If the wall clock is earlier than the last trusted checkpoint after reboot, fail closed and request time review. If clock state is uncertain, do not silently grant a fresh allowance.
- A later optional online release may use a trusted server-time checkpoint, but must not upload media files.

# 8. Technical architecture

## 8.1 Recommended stack

| Layer | Technology / decision |
|---|---|
| App framework | Expo SDK 58 stable, React Native 0.88 |
| Language | TypeScript, strict mode |
| Navigation | Expo Router |
| UI state | Zustand for transient UI; policy state remains in domain/repository layer |
| Video | `expo-video` if native enforcement spike passes; otherwise custom Android Media3/ExoPlayer guarded view |
| Database | `expo-sqlite`, migrations and foreign keys enabled |
| Files | Expo FileSystem for app-private paths plus Kotlin stream-copy module for SAF `content://` sources |
| Native Android | Kotlin Expo Modules API / config plugin for SAF, share intents, monotonic clock, boot count and guarded playback |
| Styling | NativeWind or StyleSheet; choose one and keep tokens centralized |
| Charts | A maintained React Native chart library compatible with RN 0.88; confirm in spike |
| Local notifications | `expo-notifications` with permission requested contextually |
| Secure preferences | Android Keystore-backed secure storage for app-lock credentials/tokens; do not store raw PIN |
| Tests | Jest/Vitest-style domain tests, React Native Testing Library, Android instrumentation tests, Maestro or Detox for critical journeys |
| Backend | None in v1 |

As recorded in the Expo SDK 58 reference at this document date, SDK 58 targets Android 7+ (API 24+), compiles against Android API 37 and targets API 36. Re-check the current Expo Android build table before starting a release build. Use `npx expo install` for Expo SDK packages so the installed package versions match SDK 58. Pin the resulting lockfile. Use a custom development build; Expo Go is not a release/test substitute for native SAF, share and clock integrations.

## 8.2 Module boundaries

```text
src/
  app/                 Expo Router screens and route layouts
  components/          Reusable UI components
  features/
    library/            Media browsing, folders, series and metadata
    importer/           Picker/share flow, copy queue and validation
    player/             Player UI and guarded playback controller
    allowance/          Daily-window and Flex Pass policy engine
    discipline/         XP, ranks, streaks and achievements
    analytics/          Aggregations and charts
    settings/           Reset, timezone, notifications and privacy
  domain/
    entities/           Typed domain models
    services/           Pure policy/rank/date calculation services
    errors/             Domain error codes
  data/
    db/                 SQLite connection, migrations, queries
    repositories/       Repository implementations
    filesystem/         Private media path abstraction
  native/
    clock/              Kotlin clock snapshot and integrity signals
    importer/           Kotlin SAF URI resolver and streaming copier
    share/              ACTION_SEND / ACTION_SEND_MULTIPLE receiver
    playback/           Native deadline watchdog / Media3 adapter
  state/                Zustand UI stores only
  theme/                Design tokens and theme
  utils/                Formatting and safe helpers
```

## 8.3 Architectural rules

- UI never writes directly to SQLite. UI calls feature services/repositories.
- Policy decisions are deterministic domain functions with unit tests.
- A playback start must be authorized transactionally before the player begins.
- Native events are treated as untrusted until validated against current session ID, boot count and player state.
- File paths stored in SQLite are relative storage keys, not arbitrary external URIs.
- Media copy is streaming; never load an entire video into JS memory.
- No video or thumbnail is uploaded to a server in v1.
- All data mutation uses transactions and idempotency keys where a duplicate event could award XP twice.

# 9. Database design

SQLite is the source of truth for library metadata, allowance state, sessions, pass usage and discipline history. Enable foreign keys, WAL mode where appropriate, parameterized SQL and versioned migrations. Timestamps are stored as UTC epoch milliseconds; display dates are formatted in the saved rule time zone.

## 9.1 Entity overview

| Table | Purpose |
|---|---|
| `app_settings` | Single local profile, reset time, rule zone and app preferences |
| `media_folders` | User-created or imported folder hierarchy |
| `media_series` | Series-level metadata |
| `media_seasons` | Seasons belonging to a series |
| `media_items` | Movie/episode metadata and private file key |
| `daily_windows` | One record per fixed daily allowance window |
| `playback_sessions` | User-visible playback session summary |
| `playback_segments` | Actual active playback intervals used for accounting |
| `flex_passes` | Monthly exception activations, unique by month key |
| `blocked_attempts` | Rejected playback actions and reasons |
| `points_ledger` | Append-only XP transactions and idempotency keys |
| `achievement_definitions` | Static rank/achievement catalog |
| `user_achievements` | Unlocked achievements |
| `clock_audit_events` | Clock/time-zone/boot integrity events |
| `import_jobs` | Import queue, progress and errors |

## 9.2 SQLite schema (baseline)

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE app_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  reset_minute_of_day INTEGER NOT NULL DEFAULT 0
    CHECK (reset_minute_of_day BETWEEN 0 AND 1439),
  time_zone_id TEXT NOT NULL,
  pending_reset_minute_of_day INTEGER,
  pending_time_zone_id TEXT,
  theme TEXT NOT NULL DEFAULT 'system'
    CHECK (theme IN ('system','light','dark')),
  notifications_enabled INTEGER NOT NULL DEFAULT 0,
  app_lock_enabled INTEGER NOT NULL DEFAULT 0,
  rules_version INTEGER NOT NULL DEFAULT 1,
  created_at_utc_ms INTEGER NOT NULL,
  updated_at_utc_ms INTEGER NOT NULL
);

CREATE TABLE media_folders (
  id TEXT PRIMARY KEY,
  parent_folder_id TEXT REFERENCES media_folders(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  origin TEXT NOT NULL DEFAULT 'user'
    CHECK (origin IN ('user','imported')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at_utc_ms INTEGER NOT NULL,
  updated_at_utc_ms INTEGER NOT NULL
);

CREATE TABLE media_series (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  artwork_storage_key TEXT,
  release_year INTEGER,
  created_at_utc_ms INTEGER NOT NULL,
  updated_at_utc_ms INTEGER NOT NULL
);

CREATE TABLE media_seasons (
  id TEXT PRIMARY KEY,
  series_id TEXT NOT NULL REFERENCES media_series(id) ON DELETE CASCADE,
  season_number INTEGER NOT NULL,
  title TEXT,
  created_at_utc_ms INTEGER NOT NULL,
  UNIQUE(series_id, season_number)
);

CREATE TABLE media_items (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('movie','episode')),
  title TEXT NOT NULL,
  series_id TEXT REFERENCES media_series(id) ON DELETE SET NULL,
  season_id TEXT REFERENCES media_seasons(id) ON DELETE SET NULL,
  episode_number INTEGER,
  folder_id TEXT REFERENCES media_folders(id) ON DELETE SET NULL,
  storage_key TEXT NOT NULL UNIQUE,
  source_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_extension TEXT,
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes >= 0),
  sha256 TEXT NOT NULL,
  duration_ms INTEGER,
  artwork_storage_key TEXT,
  playback_position_ms INTEGER NOT NULL DEFAULT 0,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  import_status TEXT NOT NULL DEFAULT 'ready'
    CHECK (import_status IN ('copying','ready','missing','error','deleted')),
  imported_at_utc_ms INTEGER NOT NULL,
  last_played_at_utc_ms INTEGER,
  deleted_at_utc_ms INTEGER,
  CHECK ((kind = 'movie' AND season_id IS NULL) OR kind = 'episode')
);
CREATE INDEX idx_media_items_kind ON media_items(kind, deleted_at_utc_ms);
CREATE INDEX idx_media_items_series_season ON media_items(series_id, season_id, episode_number);
CREATE INDEX idx_media_items_sha256 ON media_items(sha256);

CREATE TABLE daily_windows (
  id TEXT PRIMARY KEY,
  window_start_utc_ms INTEGER NOT NULL UNIQUE,
  window_end_utc_ms INTEGER NOT NULL,
  local_date_key TEXT NOT NULL,
  time_zone_id TEXT NOT NULL,
  reset_minute_of_day INTEGER NOT NULL,
  consumed_media_id TEXT,
  pending_media_id TEXT,
  pending_expires_at_utc_ms INTEGER,
  used_playback_ms INTEGER NOT NULL DEFAULT 0
    CHECK (used_playback_ms BETWEEN 0 AND 4800000),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','closed','planned_exception','clock_review')),
  compliant_evaluated_at_utc_ms INTEGER,
  created_at_utc_ms INTEGER NOT NULL,
  updated_at_utc_ms INTEGER NOT NULL
);
CREATE INDEX idx_daily_windows_end ON daily_windows(window_end_utc_ms);

CREATE TABLE playback_sessions (
  id TEXT PRIMARY KEY,
  media_item_id TEXT NOT NULL REFERENCES media_items(id),
  daily_window_id TEXT REFERENCES daily_windows(id),
  mode TEXT NOT NULL CHECK (mode IN ('standard','flex')),
  started_at_utc_ms INTEGER NOT NULL,
  ended_at_utc_ms INTEGER,
  total_playback_ms INTEGER NOT NULL DEFAULT 0,
  last_position_ms INTEGER NOT NULL DEFAULT 0,
  end_reason TEXT,
  created_at_utc_ms INTEGER NOT NULL
);
CREATE INDEX idx_playback_sessions_started ON playback_sessions(started_at_utc_ms);

CREATE TABLE playback_segments (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES playback_sessions(id) ON DELETE CASCADE,
  boot_count INTEGER NOT NULL,
  start_wall_utc_ms INTEGER NOT NULL,
  end_wall_utc_ms INTEGER,
  start_elapsed_realtime_ms INTEGER NOT NULL,
  end_elapsed_realtime_ms INTEGER,
  actual_playback_ms INTEGER NOT NULL DEFAULT 0,
  close_reason TEXT
);
CREATE INDEX idx_segments_session ON playback_segments(session_id);

CREATE TABLE flex_passes (
  id TEXT PRIMARY KEY,
  month_key TEXT NOT NULL UNIQUE,
  time_zone_id TEXT NOT NULL,
  activated_at_utc_ms INTEGER NOT NULL,
  expires_at_utc_ms INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','expired')),
  created_at_utc_ms INTEGER NOT NULL
);
CREATE INDEX idx_flex_pass_expiry ON flex_passes(expires_at_utc_ms, status);

CREATE TABLE blocked_attempts (
  id TEXT PRIMARY KEY,
  media_item_id TEXT,
  attempted_at_utc_ms INTEGER NOT NULL,
  daily_window_id TEXT REFERENCES daily_windows(id),
  attempt_type TEXT NOT NULL
    CHECK (attempt_type IN ('new_item','resume','player_start')),
  reason_code TEXT NOT NULL,
  details_json TEXT
);
CREATE INDEX idx_blocked_attempts_date ON blocked_attempts(attempted_at_utc_ms);

CREATE TABLE points_ledger (
  id TEXT PRIMARY KEY,
  event_key TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  points_delta INTEGER NOT NULL,
  source_window_id TEXT REFERENCES daily_windows(id),
  created_at_utc_ms INTEGER NOT NULL,
  metadata_json TEXT
);
CREATE INDEX idx_points_created ON points_ledger(created_at_utc_ms);

CREATE TABLE achievement_definitions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  requirement_type TEXT NOT NULL,
  requirement_value INTEGER NOT NULL,
  points_bonus INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE user_achievements (
  id TEXT PRIMARY KEY,
  achievement_id TEXT NOT NULL REFERENCES achievement_definitions(id),
  unlocked_at_utc_ms INTEGER NOT NULL,
  UNIQUE(achievement_id)
);

CREATE TABLE clock_audit_events (
  id TEXT PRIMARY KEY,
  event_at_utc_ms INTEGER NOT NULL,
  boot_count INTEGER NOT NULL,
  wall_utc_ms INTEGER NOT NULL,
  elapsed_realtime_ms INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  delta_ms INTEGER,
  details_json TEXT
);

CREATE TABLE import_jobs (
  id TEXT PRIMARY KEY,
  source_uri_label TEXT,
  source_filename TEXT NOT NULL,
  target_storage_key TEXT,
  expected_size_bytes INTEGER,
  copied_bytes INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL
    CHECK (status IN ('queued','copying','validating','completed','failed','cancelled')),
  error_code TEXT,
  created_at_utc_ms INTEGER NOT NULL,
  updated_at_utc_ms INTEGER NOT NULL
);
CREATE INDEX idx_import_jobs_status ON import_jobs(status, created_at_utc_ms);
```

## 9.3 Data integrity rules

- `daily_windows.used_playback_ms` must never exceed 4,800,000 for standard playback. Flex playback is not written to this counter.
- `consumed_media_id` is a stable ID snapshot, not a cascading foreign key. Deleting a media file must not clear the daily restriction and allow a second item that day.
- Deleting imported media should soft-delete metadata if referenced by playback history or allowance state. The physical file can then be removed after the transaction.
- `flex_passes.month_key` is unique. Pass creation and insertion of the monthly key occur in one transaction.
- `points_ledger.event_key` prevents duplicate XP when a window is evaluated more than once after restart.
- `playback_segments` are append-oriented. Closed segments are not reopened; resume creates a new segment.
- Import records are marked `ready` only after the file copy, size validation and checksum complete.

# 10. Media import, storage and supported-source behavior

## 10.1 Import methods

1. **Pick files:** use Android `ACTION_OPEN_DOCUMENT` for one or multiple selected files.
2. **Select folder:** use `ACTION_OPEN_DOCUMENT_TREE` and traverse only the user-selected tree, subject to Android and provider restrictions.
3. **Share into ReelGuard:** register intent handling for `ACTION_SEND` and `ACTION_SEND_MULTIPLE` for video MIME types and compatible `content://` URIs.
4. **File manager Open With:** support ReelGuard as an available target when a file manager provides a compatible URI grant.

## 10.2 Source behavior

- **Telegram:** import a downloaded video when Telegram exposes it through Share/Open With or a user-selected folder/document provider. Do not inspect Telegram's private app data.
- **VidMate:** import a completed file when it is visible through the Android picker or share sheet. Do not bypass its app sandbox.
- **YouTube:** do not build a downloader, scraper or DRM bypass. Import only a separately obtained local file that the user is authorized to possess and play. YouTube's own protected/offline content is not treated as an ordinary local file.
- **Other providers:** behave according to the access granted by Android's document provider. A provider may not expose its content; show a clear unsupported-source message rather than attempting to bypass it.

## 10.3 Copy process

1. Resolve URI and query display name, MIME type and size where available.
2. Validate video MIME/extension and storage capacity.
3. Create import job and `.partial` destination under app-private internal storage.
4. Stream-copy in bounded chunks (suggested 1–4 MiB) using native `ContentResolver` streams; calculate SHA-256 while copying.
5. Report progress and handle cancellation.
6. Verify byte count when source size is known; finalize the filename atomically.
7. Extract duration/metadata and optional thumbnail using Android media metadata APIs.
8. Insert media item with `import_status='ready'` in a transaction.
9. On failure, delete partial output and mark the job failed; never show an incomplete file as playable.
10. Leave the source file untouched. No auto-delete of originals.

## 10.4 Storage policy

- Media root: app-private internal files directory, for example `files/media/<media-id>.<ext>`.
- Store only a relative `storage_key` in SQLite and resolve it through a storage abstraction.
- Check available storage before import; show estimated required space and remaining space.
- Internal app-specific storage protects files from ordinary access by other apps, but files are removed on app uninstall. State this in Settings and the uninstall warning.
- No storage-wide permission is required for normal user-selected imports. Use narrowly scoped Android URI grants.

# 11. Non-functional requirements

| ID | Category | Requirement / target |
|---|---|---|
| NFR-001 | Offline | Library, playback, restrictions, pass, rank and analytics operate without internet. |
| NFR-002 | Enforcement | Standard playback must stop at 80:00 with maximum 1-second overshoot during normal operation. |
| NFR-003 | Accuracy | Count elapsed active foreground playback, not media position. |
| NFR-004 | Reliability | Allowance and pass state survive process death and device restart to the extent allowed by local clock integrity. |
| NFR-005 | Import | Streaming copy must not load an entire video in memory; support large files subject to free storage. |
| NFR-006 | Performance | Cold start target under 3 seconds on a mid-range supported device; library list first render under 500 ms for 1,000 items on representative hardware. |
| NFR-007 | Responsiveness | Playback controls respond within 200 ms under normal load; import and analytics do not block the UI thread. |
| NFR-008 | Accessibility | Text scaling, accessible labels, adequate contrast and screen-reader navigation for essential actions. |
| NFR-009 | Privacy | No account, ad SDK, analytics SDK or video upload in v1. Keep logs local. |
| NFR-010 | Security | Use app-private storage, parameterized SQL, OS URI grants and Android Keystore for secrets. |
| NFR-011 | Battery | No persistent background polling; pause media on background and use local scheduled notifications only when enabled. |
| NFR-012 | Maintainability | Domain policy logic is isolated, typed and unit-tested; DB migrations are versioned. |
| NFR-013 | Compatibility | Build against Expo SDK 58's supported Android toolchain; verify on API 24+ and current target Android API. |
| NFR-014 | Recovery | Interrupted imports are resumable or cleanly restartable; partial files are never listed as ready. |

# 12. Permissions and Android platform behavior

| Capability | Platform mechanism | Permission approach |
|---|---|---|
| Select individual videos | `ACTION_OPEN_DOCUMENT` | User selection; persist URI grant only when needed |
| Select folder | `ACTION_OPEN_DOCUMENT_TREE` | User explicitly chooses tree; respect Android 11+ restricted roots |
| Receive shared video | `ACTION_SEND` / `ACTION_SEND_MULTIPLE` | Consume temporary URI grant and copy immediately |
| Local notifications | Android notification runtime permission where required | Explain purpose and request contextually |
| Biometrics | BiometricPrompt | Optional; PIN fallback and recovery path |
| Clock timing | `SystemClock.elapsedRealtime()` | No runtime permission |
| Boot detection | `Settings.Global.BOOT_COUNT` when supported | Read-only platform signal; gracefully fall back if unavailable |
| Media metadata | `MediaMetadataRetriever` / Media3 | Operate on app-owned local file |

Do not request broad `MANAGE_EXTERNAL_STORAGE` merely to import files. Do not inspect private directories belonging to Telegram, VidMate or YouTube. A document-provider URI is valid only while its grant remains valid; copy the file into private storage promptly.

# 13. Error handling and edge cases

| Scenario | Required behavior |
|---|---|
| User opens a second item after first item started | Block; log `DIFFERENT_ITEM_ALREADY_CONSUMED`; show next reset and permitted item. |
| User resumes same item after 80 minutes | Block; log `DAILY_TIME_EXHAUSTED`. |
| Player opens but file fails before playback | Clear pending reservation; no daily item/time consumed. |
| User pauses for 20 minutes | Charge no time during pause; same item remains resumable. |
| App backgrounds | Pause immediately and close segment. |
| Screen turns off | Pause; do not count background playback. |
| User requests PiP | Reject or exit player; PiP disabled in v1. |
| Video ends after 30 minutes | Keep item slot consumed; do not allow a second item. |
| Daily reset occurs while playing | Pause and close old segment; new daily window becomes available. |
| 80-minute boundary occurs while playing | Pause at remaining budget; save position and lock. |
| Flex Pass expires while playing | Pause, close FLEX segment, re-evaluate standard rules. |
| Pass is activated twice in same month | Reject second activation; retain original pass record. |
| Pass spans month boundary | Keep current pass active until expiry; next month's pass may be activated only after current pass expires. |
| User changes reset time during a daily window | Stage setting; apply at next boundary only. |
| User changes device time backwards/forwards while app runs | Record clock anomaly; block new playback until review. |
| Device reboots during playback | Close segment at last persisted checkpoint; do not compare monotonic times across boots; evaluate wall-clock integrity. |
| Android provider returns unreadable URI | Show source inaccessible; do not crash; no library item created. |
| Device lacks enough free storage | Abort before copy; show required/available bytes. |
| Duplicate SHA-256 found | Offer skip or link to existing entry; do not duplicate stored file by default. |
| Import cancelled mid-copy | Delete partial file; persist cancelled job for history/retry. |
| Media codec unsupported | Show unsupported format/codec message; do not consume allowance unless actual playback began. |
| App uninstalled or app data cleared | Local library and policy history may be lost; clearly disclose this limitation. |

# 14. Acceptance criteria and test plan

## 14.1 Policy engine tests — P0

| Test ID | Given / When | Expected result |
|---|---|---|
| AT-001 | New daily window; user starts Movie A | Movie A consumes the item slot only when active playback begins. |
| AT-002 | Movie A has started; user starts Episode B | Blocked; B does not play; attempt logged. |
| AT-003 | Movie A paused after 20 min; user resumes Movie A | Allowed; only active playback total is charged. |
| AT-004 | Movie A paused; user starts another item | Blocked despite remaining minutes. |
| AT-005 | Daily playback reaches 4,800,000 ms | Player pauses and subsequent starts/resumes are blocked. |
| AT-006 | User watches 35-minute episode to completion | Episode slot remains consumed; another episode is blocked. |
| AT-007 | Device clock reaches configured reset time | Active player pauses; new allowance window begins. |
| AT-008 | App launches after a reset boundary | Old window closes and current window is loaded before playback decision. |
| AT-009 | User changes reset time during a window | Existing window remains unchanged; new schedule applies next boundary. |
| AT-010 | User activates pass | Pass is saved with expiry exactly 86,400,000 ms after activation. |
| AT-011 | Pass active; user plays multiple items and >80 minutes | Playback allowed; standard daily counters unchanged. |
| AT-012 | Pass expires after user already consumed daily item | Player pauses; different item remains blocked. |
| AT-013 | Pass expires in a fresh daily window with no standard item consumed | One item and up to 80 minutes are available. |
| AT-014 | User tries another pass in same month | Rejected; one unique month key remains. |
| AT-015 | Crash occurs after XP transaction and app relaunches | XP is not duplicated because event key is unique. |
| AT-016 | Player buffers for 60 seconds | No viewing time is charged during buffering. |
| AT-017 | User seeks forward/backward | No time refund or extra charge from seek distance; active elapsed time continues. |
| AT-018 | App backgrounds during playback | Player pauses and segment closes; background time is not charged. |
| AT-019 | JS thread is deliberately stalled in test build | Native watchdog pauses player within 1 second of deadline. |
| AT-020 | Wall clock moves >120 seconds relative to monotonic clock in same boot | Clock anomaly recorded and new playback blocked pending review. |

## 14.2 Import tests — P0/P1

- Import one MP4 through `ACTION_OPEN_DOCUMENT` and verify copy, SHA-256, metadata and playback.
- Import multiple videos; a failure on one item must not corrupt successful items.
- Import a folder tree and verify only user-granted descendants are enumerated.
- Import a file shared from a provider with a `content://` URI.
- Import a large file while monitoring memory; process must not allocate a buffer proportional to file size.
- Cancel during copy; partial file is deleted and no playable item is created.
- Re-import identical bytes; duplicate detection finds the matching SHA-256.
- Fill storage during import; job fails gracefully and does not mark item ready.
- Verify the source file remains untouched after successful import.

## 14.3 UI and regression tests

- First-run onboarding saves reset and time-zone settings.
- Every locked state provides reason and next eligible time.
- Library search/filter/sort works for movies, series, seasons and episodes.
- History and rank survive app restart.
- Font scaling and screen-reader labels work on core flows.
- Notifications can be declined without affecting core playback restrictions.
- Settings changes do not mutate existing daily windows.

## 14.4 Release exit criteria

- All P0 acceptance tests pass on at least two physical Android devices.
- Native watchdog spike is proven; no JS-only enforcement is accepted.
- No critical crash, import corruption or allowance duplication defects remain.
- Database migrations are tested from an empty DB and previous released DB.
- Privacy/limitations copy is visible in onboarding and Settings.
- A release build is tested offline with Wi-Fi and mobile data disabled.

# 15. Development plan and implementation tasks

Estimates are engineering effort ranges, not calendar promises. Tasks can be parallelized after the architecture and data contracts are agreed.

## Phase 0 — Technical proof and project setup (3–5 engineer-days)

| ID | Task | Deliverable | Depends on |
|---|---|---|---|
| T-001 | Create Expo SDK 58 app, TypeScript strict mode, lint/format/test scripts | Clean Android project and pinned lockfile | — |
| T-002 | Verify RN 0.88 native build on target test devices | Build matrix and minimum device notes | T-001 |
| T-003 | Prototype Android SAF file and folder picker | Native importer spike with returned URIs | T-001 |
| T-004 | Prototype monotonic clock bridge and boot count | `ClockSnapshot` module and tests | T-001 |
| T-005 | Prove native playback watchdog can pause the underlying player | Decision: guarded expo-video or custom Media3 view | T-001, T-004 |
| T-006 | Verify video formats/codecs on representative devices | Supported-format matrix | T-005 |

**Phase 0 exit gate:** Do not implement the full player until T-005 proves native enforcement. This is the largest technical risk.

## Phase 1 — Foundation and local library (6–9 engineer-days)

| ID | Task | Deliverable | Depends on |
|---|---|---|---|
| T-010 | Set up Expo Router, theme tokens and five-tab navigation | App shell and reusable UI primitives | T-001 |
| T-011 | Implement SQLite connection, migrations, repositories | Versioned local persistence | T-001 |
| T-012 | Implement media folder/series/season/item CRUD | Library domain and screens | T-011 |
| T-013 | Implement user-selected file import and streaming copy | Private storage importer | T-003, T-011 |
| T-014 | Add share intents for one/multiple videos | Telegram/VidMate-compatible share-in where supported | T-003, T-013 |
| T-015 | Add checksum, duplicate check, metadata and thumbnail extraction | Import review and progress UI | T-013 |
| T-016 | Build Home, Library, Series, Season and Item detail screens | Browsable media library | T-010, T-012 |

## Phase 2 — Allowance engine and player (8–12 engineer-days)

| ID | Task | Deliverable | Depends on |
|---|---|---|---|
| T-020 | Implement fixed-window/time-zone calculation pure service | Unit-tested boundary calculation | T-011 |
| T-021 | Implement clock integrity monitor | Audit events and clock-review state | T-004, T-011 |
| T-022 | Implement transactional eligibility service and pending reservation | One-item lock and deterministic reasons | T-020, T-021 |
| T-023 | Implement guarded player and segment persistence | Play/pause/seek/resume with active-time accounting | T-005, T-022 |
| T-024 | Implement background/screen-off/reset pause handling | Lifecycle-safe pause behavior | T-023 |
| T-025 | Implement exact 80-minute stop and lock UI | 80-minute policy complete | T-023 |
| T-026 | Implement player crash/restart recovery | Safe recovery from process death/reboot | T-021, T-023 |

## Phase 3 — Flex Pass, rank and insights (5–8 engineer-days)

| ID | Task | Deliverable | Depends on |
|---|---|---|---|
| T-030 | Implement monthly pass service and unique month-key transaction | 24-hour exception behavior | T-020, T-011 |
| T-031 | Implement pass confirmation/status screens and expiry handling | User-facing Flex Pass flow | T-030, T-023 |
| T-032 | Implement blocked-attempt repository and event reasons | Reliable attempt history | T-022 |
| T-033 | Implement XP ledger, rank thresholds, streaks and achievements | Idempotent discipline system | T-011, T-020 |
| T-034 | Implement History, Rank and Stats screens | Analytics and reporting | T-032, T-033 |
| T-035 | Implement optional local notifications | Availability/pass reminders | T-020, T-030 |

## Phase 4 — Hardening and release (6–10 engineer-days)

| ID | Task | Deliverable | Depends on |
|---|---|---|---|
| T-040 | Run policy, time-zone, DST and pass edge-case suite | Test evidence | T-020–T-035 |
| T-041 | Run large-file, provider and low-storage import tests | Import reliability report | T-013–T-015 |
| T-042 | Run physical-device background, reboot and clock-change tests | Android behavior report | T-021–T-026 |
| T-043 | Add accessibility, empty/error states and help copy | UX completion | T-016, T-031, T-034 |
| T-044 | Add data export/delete confirmations and uninstall warning | Privacy-safe settings | T-043 |
| T-045 | Build signed release candidate and offline regression suite | Installable Android release candidate | All P0/P1 |

**Estimated total:** approximately 28–44 engineer-days after the initial technical proof, depending on the native player path, device coverage and import-provider behavior. The estimates exclude app-store review and future cloud backup.

# 16. Suggested delivery order and team ownership

For a small team, separate work by stable interfaces rather than allowing multiple developers to modify the policy engine or database schema independently.

| Workstream | Ownership | Main outputs |
|---|---|---|
| Mobile shell and UI | Mobile/UI developer | Navigation, onboarding, Home, Library, settings and visual system |
| Import and storage | Android/native developer | SAF/share intents, streaming copy, private storage, metadata and thumbnails |
| Playback and clock | Android/native developer | Media3/Expo integration, monotonic clock, native watchdog and lifecycle pause |
| Domain and persistence | TypeScript/backend-minded developer | SQLite schema, migrations, repositories, allowance engine and Flex Pass |
| Quality and analytics | QA/product developer | Test matrix, XP/rank, reports, edge cases and release validation |

One person should own migrations and one person should own allowance policy changes. Other developers should use the repository/domain interfaces rather than directly editing policy tables.

# 17. Security, privacy and responsible-use requirements

- No sign-in, ad tracking, third-party analytics or video upload in v1.
- Explain exactly what is stored locally: media files, file metadata, viewing sessions, blocked attempts, pass history and XP.
- Use Android's app-private internal storage for copied media.
- Keep user-selected URI access narrow and copy immediately; do not crawl unrelated storage.
- Do not collect screen contents, other-app activity, contacts, location or unrelated device data.
- An optional app lock protects casual access; it is not an anti-tamper guarantee.
- Provide a local data deletion flow with a second confirmation and explain that deletion removes viewing/rank history and local media.
- Provide an uninstall warning because app-private files are removed with the app.
- Be transparent that clearing data, uninstalling, rooting or using an external player can bypass local-only enforcement.
- Treat blocked-attempt data neutrally. Do not shame or penalize users for urges or repeated blocked actions.

# 18. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| JS thread stalls and player keeps running | Daily cap exceeded | Native watchdog and guarded Media3 path; P0 proof before implementation. |
| Device wall clock manipulation | Reset/pass expiry can be bypassed | Monotonic clock within boot, audit events, fail-closed anomaly handling; disclose offline limitation. |
| Device reboot during active segment | Uncertain elapsed time | Frequent checkpoint, boot-count detection, close segment at last checkpoint and conservative recovery. |
| Provider cannot expose Telegram/VidMate file | Import fails | Support share and SAF; explain provider restrictions; do not bypass sandbox. |
| Large video exhausts memory/storage | App crash or partial corruption | Streaming native copy, space preflight, partial files, cleanup and progress. |
| Unsupported codec/container | Video fails to play | Device format matrix, codec-aware error state and known-format help. |
| Uninstall clears private files | User loses library | Visible warning; future user-initiated export/backup. |
| Duplicate video re-encoded with a different hash | Possible same film imported twice | Exact hash duplicate detection; optional metadata/manual duplicate link in later release. |
| User watches outside ReelGuard | Product overclaims control | Clear product boundary; do not request intrusive device-admin privileges in v1. |

# 19. Definition of done

A feature is complete only when:

1. Its acceptance criteria pass on a physical Android device.
2. It has loading, empty, success and error states appropriate to the feature.
3. Database changes have a migration and rollback/recovery consideration.
4. Policy changes have deterministic unit tests and edge-case tests.
5. Sensitive data remains local and is not written to production logs.
6. Accessibility labels and text scaling are checked on essential actions.
7. The feature works with airplane mode enabled unless explicitly marked as an optional online enhancement.

The v1 release is complete when all P0 requirements pass, no P0/P1 data-integrity defects remain, the native watchdog passes its stall test, and the product limitations are visible to users.

# 20. Official technical references

The following primary references informed the platform decisions. Verify package compatibility again when starting implementation because SDKs and Android platform rules can change.

1. Expo SDK reference and version compatibility: <https://docs.expo.dev/versions/latest/>.
2. Expo SDK 58 release notes: <https://expo.dev/changelog/sdk-58>.
3. Expo Video API: <https://docs.expo.dev/versions/latest/sdk/video/>.
4. Expo SQLite API: <https://docs.expo.dev/versions/latest/sdk/sqlite/>.
5. Android Storage Access Framework and shared documents: <https://developer.android.com/training/data-storage/shared/documents-files>.
6. Android app-specific storage: <https://developer.android.com/training/data-storage/app-specific>.
7. Android SystemClock reference (`elapsedRealtime`): <https://developer.android.com/reference/android/os/SystemClock>.
8. Android Settings.Global (`BOOT_COUNT`): <https://developer.android.com/reference/android/provider/Settings.Global>.

---

**End of SRS — ReelGuard v1.0**
