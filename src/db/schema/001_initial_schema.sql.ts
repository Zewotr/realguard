import { Migration } from '../types';

export const migration001: Migration = {
  version: 1,
  name: '001_initial_schema',
  sql: `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS app_settings (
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

CREATE TABLE IF NOT EXISTS media_folders (
  id TEXT PRIMARY KEY,
  parent_folder_id TEXT REFERENCES media_folders(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  origin TEXT NOT NULL DEFAULT 'user'
    CHECK (origin IN ('user','imported')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at_utc_ms INTEGER NOT NULL,
  updated_at_utc_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS media_series (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  artwork_storage_key TEXT,
  release_year INTEGER,
  created_at_utc_ms INTEGER NOT NULL,
  updated_at_utc_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS media_seasons (
  id TEXT PRIMARY KEY,
  series_id TEXT NOT NULL REFERENCES media_series(id) ON DELETE CASCADE,
  season_number INTEGER NOT NULL,
  title TEXT,
  created_at_utc_ms INTEGER NOT NULL,
  UNIQUE(series_id, season_number)
);

CREATE TABLE IF NOT EXISTS media_items (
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
CREATE INDEX IF NOT EXISTS idx_media_items_kind ON media_items(kind, deleted_at_utc_ms);
CREATE INDEX IF NOT EXISTS idx_media_items_series_season ON media_items(series_id, season_id, episode_number);
CREATE INDEX IF NOT EXISTS idx_media_items_sha256 ON media_items(sha256);

CREATE TABLE IF NOT EXISTS daily_windows (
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
CREATE INDEX IF NOT EXISTS idx_daily_windows_end ON daily_windows(window_end_utc_ms);

CREATE TABLE IF NOT EXISTS playback_sessions (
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
CREATE INDEX IF NOT EXISTS idx_playback_sessions_started ON playback_sessions(started_at_utc_ms);

CREATE TABLE IF NOT EXISTS playback_segments (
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
CREATE INDEX IF NOT EXISTS idx_segments_session ON playback_segments(session_id);

CREATE TABLE IF NOT EXISTS flex_passes (
  id TEXT PRIMARY KEY,
  month_key TEXT NOT NULL UNIQUE,
  time_zone_id TEXT NOT NULL,
  activated_at_utc_ms INTEGER NOT NULL,
  expires_at_utc_ms INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','expired')),
  created_at_utc_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_flex_pass_expiry ON flex_passes(expires_at_utc_ms, status);

CREATE TABLE IF NOT EXISTS blocked_attempts (
  id TEXT PRIMARY KEY,
  media_item_id TEXT,
  attempted_at_utc_ms INTEGER NOT NULL,
  daily_window_id TEXT REFERENCES daily_windows(id),
  attempt_type TEXT NOT NULL
    CHECK (attempt_type IN ('new_item','resume','player_start')),
  reason_code TEXT NOT NULL,
  details_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_blocked_attempts_date ON blocked_attempts(attempted_at_utc_ms);

CREATE TABLE IF NOT EXISTS points_ledger (
  id TEXT PRIMARY KEY,
  event_key TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  points_delta INTEGER NOT NULL,
  source_window_id TEXT REFERENCES daily_windows(id),
  created_at_utc_ms INTEGER NOT NULL,
  metadata_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_points_created ON points_ledger(created_at_utc_ms);

CREATE TABLE IF NOT EXISTS achievement_definitions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  requirement_type TEXT NOT NULL,
  requirement_value INTEGER NOT NULL,
  points_bonus INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_achievements (
  id TEXT PRIMARY KEY,
  achievement_id TEXT NOT NULL REFERENCES achievement_definitions(id),
  unlocked_at_utc_ms INTEGER NOT NULL,
  UNIQUE(achievement_id)
);

CREATE TABLE IF NOT EXISTS clock_audit_events (
  id TEXT PRIMARY KEY,
  event_at_utc_ms INTEGER NOT NULL,
  boot_count INTEGER NOT NULL,
  wall_utc_ms INTEGER NOT NULL,
  elapsed_realtime_ms INTEGER NOT NULL,
  event_type TEXT NOT NULL,
  delta_ms INTEGER,
  details_json TEXT
);

CREATE TABLE IF NOT EXISTS import_jobs (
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
CREATE INDEX IF NOT EXISTS idx_import_jobs_status ON import_jobs(status, created_at_utc_ms);
`,
};

