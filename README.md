<div align="center">
  <img src="./assets/logo.png" alt="ReelGuard Movies Logo" width="140" />
  <h1>ReelGuard Movies</h1>
  <p><strong>Enjoy entertainment intentionally, without allowing entertainment to take over the day.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Platform-Android%20(API%2024%2B)-167A59?style=flat-square" alt="Android" />
    <img src="https://img.shields.io/badge/Expo-SDK%2058-0D1A15?style=flat-square" alt="Expo SDK 58" />
    <img src="https://img.shields.io/badge/React%20Native-0.88.1-172821?style=flat-square" alt="React Native" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-2F5068?style=flat-square" alt="TypeScript Strict" />
    <img src="https://img.shields.io/badge/Database-SQLite%20(Offline--First)-0F5840?style=flat-square" alt="SQLite Offline First" />
  </p>
</div>

---

## Overview

**ReelGuard** (branded in-app as **RealGuard Movies**) is an offline-first Android media library and intentional-viewing player built with Expo, React Native, SQLite, and custom Kotlin/Media3 native modules.

Unlike standard media players that encourage endless autoplay and marathon sessions, ReelGuard helps you watch your personal downloaded movies and TV series deliberately by enforcing explicit, transparent daily limits directly inside its native playback layer—with zero accounts, zero cloud uploads, zero ads, and zero telemetry.

> **Honest Scope & Boundaries:** ReelGuard enforces viewing limits exclusively on media played inside ReelGuard. It is not a YouTube downloader, torrent/DRM bypass tool, clinical intervention, or device-wide blocker.

---

## Core Capabilities & Product Rules

### 1. Intentional Daily Allowance
- **One Title Per Day:** Permits **1 unique movie** *or* **1 unique TV episode** per fixed daily window.
- **80-Minute Active Cap:** Enforces a maximum of **80 minutes (`4,800,000 ms`)** of active foreground playback per daily window. Paused, buffering, loading, and background time never count against your allowance.
- **Resume Within Window:** You can pause and resume the same title as needed during the active window while viewing time remains. Switching to a different title is blocked once active playback begins.
- **Mid-Video Halt & Recovery:** Reaching the 80-minute cap mid-playback immediately halts the player, persists your exact playback timestamp to SQLite, and returns you to Home with reset details.
- **Fixed Daily Reset & Time Zone Safety:** Resets at a fixed clock time (default `00:00`) anchored to your saved IANA time zone—never a rolling 24-hour timer. Staged reset-time edits only take effect at the next boundary, and DST gaps/overlaps are resolved deterministically.

### 2. Hardware-Enforced Native Playback Watchdog
- **Independent of the JS Thread:** Enforcement does not rely on JavaScript timers (`setInterval`/`setTimeout`). A custom Kotlin Media3 controller (`GuardedPlayerView`) arms an Android main-looper watchdog against kernel monotonic time (`SystemClock.elapsedRealtime()`). Even if the JS thread stalls, native playback pauses within the deadline.
- **Tamper-Resistant Clock Accounting:** Active segments track monotonic uptime within a single boot (`BOOT_COUNT`) and detect wall-clock jumps (`> 120,000 ms`) via `ClockIntegrityGuard`.
- **Rich Player Controls:** Includes variable playback speed (`0.75x`–`2.0x`), caption/subtitle toggle, screen rotation toggle, 10-second seek controls, and automatic AppState pause on backgrounding or screen lock (no PiP or autoplay-next in v1).

### 3. Smart Offline Library & Storage Management
- **Document & Folder Import:** Import individual videos or scan entire folders via Android Storage Access Framework (`expo-document-picker` & custom SAF directory bridge).
- **Duration & Metadata Filtering:** Extracts duration natively using Android `MediaMetadataRetriever`, automatically filtering out short clips under **20 minutes**, parsing `SxxExx` / `1x03` TV patterns and movie release years, and stripping noisy release tags.
- **Sequential Episode Progression:** Lists episodes with clear `NEXT`, `WATCHED`, and `WAITING` tags alongside lock badges (`🔒`). Completing a video prompts to remove it so the next episode unlocks cleanly for tomorrow.
- **Non-Destructive Removal:** Remove individual files or entire imported folders from your library with confirmation dialogs—original files on your device storage are never automatically deleted.

### 4. Monthly Flex Pass & Discipline Metrics
- **Once-a-Month 24-Hour Flex Pass:** Activate one **24-hour Flex Pass** per calendar month (keyed to your saved time zone) to bypass daily restrictions for special movie nights without mutating your standard daily window counters.
- **Idempotent XP & Ranks:** Earn `10 XP` per compliant day plus streak milestone bonuses (`+5`, `+15`, `+50 XP`) across 5 rank tiers (*Beginner*, *Focused*, *Disciplined*, *Consistent*, *Master*).
- **Neutral Behavioral Insights:** Tracks viewing sessions, compliant days, streaks, and blocked attempts neutrally—with zero XP penalties or shame-driven copy.

### 5. First-Time User Tour & Community Support
- **Interactive App Guide:** 5-step onboarding walkthrough (*"What You Can Do"*) explaining pointer importing, the 80-minute cap, sequential locks, Flex Pass, and player controls—revisitable anytime from Settings.
- **Developer Profile & Multi-Rail Support:** Built-in developer profile (`@Zewotr`) with live GitHub lookup (plus offline fallback) and a *Buy Me a Coffee* support screen featuring both local Ethiopian rails (Telebirr, CBE, Bank of Abyssinia, Jami) and international channels (Buy Me a Coffee, Bybit, Crypto).

---

## Architecture Overview

ReelGuard follows a strict **offline-first, layered architecture** where **SQLite (`expo-sqlite`) is the sole persistent source of truth**:

```
┌────────────────────────────────────────────────────────────────────┐
│                    Expo Router UI Layer (app/)                     │
│  Onboarding · 5-Tab Shell · Library Details · Guarded Player       │
└───────────────────────────────┬────────────────────────────────────┘
                                │ calls
┌───────────────────────────────▼────────────────────────────────────┐
│               Deterministic Feature Services (src/features/)       │
│  PolicyEngine · DailyWindowService · PlaybackSessionService        │
│  ImporterService · FlexPassService · DisciplineService             │
└───────────────────────────────┬────────────────────────────────────┘
                                │ atomic SQLite transactions
┌───────────────────────────────▼────────────────────────────────────┐
│            Repositories & SQLite Schema (src/repositories/, db/)   │
│  15 Normalized Tables · Foreign Keys · Idempotent Ledger Keys      │
└───────────────────────────────┬────────────────────────────────────┘
                                │ JSI / Expo Modules Core
┌───────────────────────────────▼────────────────────────────────────┐
│                Native Android Kotlin Modules (modules/)            │
│  reelguard-clock · reelguard-importer · reelguard-playback         │
└────────────────────────────────────────────────────────────────────┘
```

### Custom Native Modules (`modules/`)
| Module | Purpose |
|---|---|
| **`reelguard-clock`** | Exposes `System.currentTimeMillis()`, monotonic `SystemClock.elapsedRealtime()`, `BOOT_COUNT`, and runtime IANA time-zone ID. |
| **`reelguard-importer`** | Android SAF folder scanning, `MediaMetadataRetriever` duration extraction, and 64 KB chunked Kotlin file streaming with inline SHA-256 hashing. |
| **`reelguard-playback`** | Custom AndroidX Media3 `GuardedPlayerView` & looper watchdog executing native `ExoPlayer.pause()` at the exact monotonic deadline. |

---

## Repository Structure

```text
RealGuard/
├── app/                         # Expo Router screens & layouts
│   ├── (onboarding)/            # Welcome, interactive 5-step feature guide, rules, timezone
│   ├── (tabs)/                  # 5-tab navigation (Home, Library, Rank, Stats, Settings)
│   ├── import/                  # Import hub, review, and streaming progress screens
│   ├── library/                 # Movie, series, season, and folder detail views
│   ├── player/[mediaId].tsx     # Guarded media player with countdown & controls
│   ├── history/                 # Viewing history & blocked attempts log
│   ├── settings/                # Rules, storage, notifications, privacy, developer, support
│   └── pass.tsx                 # Monthly 24h Flex Pass modal
├── modules/                     # Native Android Expo Modules (Kotlin + TS bridges)
├── src/
│   ├── components/              # Reusable UI components & tokens (Header, MediaRow, etc.)
│   ├── db/                      # SQLite bootstrap, migrations, 15-table schema, MockDatabase
│   ├── features/                # Pure policy logic & transactional domain services
│   ├── native/                  # Typed TypeScript wrappers with graceful Expo Go fallbacks
│   ├── repositories/            # Data access layer over SQLite
│   ├── theme/                   # Design tokens (light theme, mint/green calm palette)
│   └── __tests__/               # Hardening matrix & Docker container tests
├── assets/                      # App icons, poster logo, adaptive icon assets
├── docs/                        # ADRs, Playback Decision, Status, Release Candidate Report
├── Dockerfile                   # < 30 MB multi-stage Alpine pre-bundle container
├── docker-compose.yml           # Local container verification orchestration
├── PRD.md                       # Product Requirements Document
└── SRS_v1.0.md                  # Normative Software Requirements Specification
```

---

## Getting Started

### Prerequisites
- **Node.js** (v20+ recommended) & **npm**
- **Android Studio / Android SDK** (API 24+ required to compile native Kotlin modules)
- **EAS CLI** (optional, for cloud APK / AAB builds): `npm install -g eas-cli`

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Metro Bundler (Development)
```bash
npm start
```
> **Note:** Custom native watchdog (`reelguard-playback`), native clock (`reelguard-clock`), and native SAF folder scanner (`reelguard-importer`) require an Android Development Build (`npm run android`) rather than standard Expo Go to run Kotlin modules. Graceful JS fallbacks allow UI inspection in Expo Go.

### 3. Build & Run Locally on Android
```bash
npm run android
```

### 4. EAS Build Profiles (`eas.json`)
```bash
# Internal development client
eas build --profile development --platform android

# Release APK (arm64-v8a optimized)
eas build --profile preview --platform android

# Universal Release APK
eas build --profile preview-universal --platform android

# Production Play Store App Bundle (.aab)
eas build --profile production --platform android
```

---

## Testing & Verification

ReelGuard enforces strict TypeScript typing and includes a comprehensive Jest test suite covering policy invariants, DST boundaries, clock tampering, reboot isolation, foreign-key safety, and metadata parsing.

```bash
# Run full Jest suite (15 test suites, 87 tests)
npm test

# Watch mode / coverage
npm run test:watch
npm run test:coverage

# Run TypeScript strict compiler check
npm run typecheck

# Run linter
npm run lint
```

---

## Pre-Bundle Docker Verification (< 30 MB)

The repository includes an ultra-lightweight **Alpine 3.20** pre-bundle container (`~8.8 MB` total image size, strictly under 30 MB) for verifying source manifests, native module integrity, and configurations:

```bash
# Build pre-bundle verification image
npm run docker:build

# Verify source layout and image size constraints
npm run docker:verify
npm run docker:size

# Or via Docker Compose
docker compose up --build
```

---

## Project Documentation

- [Product Requirements Document (`PRD.md`)](./PRD.md) — Product vision, user flows, and locked decisions
- [Software Requirements Specification (`SRS_v1.0.md`)](./SRS_v1.0.md) — Normative business rules, database schema, and acceptance tests
- [Architecture Decisions (`docs/architecture/DECISIONS.md`)](./docs/architecture/DECISIONS.md) — ADRs covering framework, SQLite persistence, clock bridge, SAF importer, and watchdog
- [Playback Decision (`docs/architecture/PLAYBACK_DECISION.md`)](./docs/architecture/PLAYBACK_DECISION.md) — Detailed threat model and native Media3 enforcement design
- [Implementation Status (`docs/implementation/STATUS.md`)](./docs/implementation/STATUS.md) — Phase-by-phase completion log and verification evidence
- [Release Candidate Report (`docs/release/RELEASE_CANDIDATE_REPORT.md`)](./docs/release/RELEASE_CANDIDATE_REPORT.md) — v1.0.0 invariant audit and readiness checklist

---

## Author

Developed by **Zewotr Lamesginew** ([@Zewotr](https://github.com/Zewotr)).

