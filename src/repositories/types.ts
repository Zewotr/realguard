/**
 * Database schema entity definitions matching SRS Section 9.2
 */

export interface AppSettings {
  id: 1;
  reset_minute_of_day: number;
  time_zone_id: string;
  pending_reset_minute_of_day: number | null;
  pending_time_zone_id: string | null;
  theme: 'system' | 'light' | 'dark';
  notifications_enabled: number;
  app_lock_enabled: number;
  rules_version: number;
  created_at_utc_ms: number;
  updated_at_utc_ms: number;
}

export interface MediaFolder {
  id: string;
  parent_folder_id: string | null;
  name: string;
  origin: 'user' | 'imported';
  sort_order: number;
  created_at_utc_ms: number;
  updated_at_utc_ms: number;
}

export interface MediaSeries {
  id: string;
  title: string;
  description: string | null;
  artwork_storage_key: string | null;
  release_year: number | null;
  created_at_utc_ms: number;
  updated_at_utc_ms: number;
}

export interface MediaSeason {
  id: string;
  series_id: string;
  season_number: number;
  title: string | null;
  created_at_utc_ms: number;
}

export interface MediaItem {
  id: string;
  kind: 'movie' | 'episode';
  title: string;
  series_id: string | null;
  season_id: string | null;
  episode_number: number | null;
  folder_id: string | null;
  storage_key: string;
  source_filename: string;
  mime_type: string;
  file_extension: string | null;
  file_size_bytes: number;
  sha256: string;
  duration_ms: number | null;
  artwork_storage_key: string | null;
  playback_position_ms: number;
  is_favorite: number;
  import_status: 'copying' | 'ready' | 'missing' | 'error' | 'deleted';
  imported_at_utc_ms: number;
  last_played_at_utc_ms: number | null;
  deleted_at_utc_ms: number | null;
}

export interface DailyWindow {
  id: string;
  window_start_utc_ms: number;
  window_end_utc_ms: number;
  local_date_key: string;
  time_zone_id: string;
  reset_minute_of_day: number;
  consumed_media_id: string | null;
  pending_media_id: string | null;
  pending_expires_at_utc_ms: number | null;
  used_playback_ms: number;
  status: 'active' | 'closed' | 'planned_exception' | 'clock_review';
  compliant_evaluated_at_utc_ms: number | null;
  created_at_utc_ms: number;
  updated_at_utc_ms: number;
}

export interface PlaybackSession {
  id: string;
  media_item_id: string;
  daily_window_id: string | null;
  mode: 'standard' | 'flex';
  started_at_utc_ms: number;
  ended_at_utc_ms: number | null;
  total_playback_ms: number;
  last_position_ms: number;
  end_reason: string | null;
  created_at_utc_ms: number;
}

export interface PlaybackSegment {
  id: string;
  session_id: string;
  boot_count: number;
  start_wall_utc_ms: number;
  end_wall_utc_ms: number | null;
  start_elapsed_realtime_ms: number;
  end_elapsed_realtime_ms: number | null;
  actual_playback_ms: number;
  close_reason: string | null;
}

export interface FlexPass {
  id: string;
  month_key: string;
  time_zone_id: string;
  activated_at_utc_ms: number;
  expires_at_utc_ms: number;
  status: 'active' | 'expired';
  created_at_utc_ms: number;
}

export interface BlockedAttempt {
  id: string;
  media_item_id: string | null;
  attempted_at_utc_ms: number;
  daily_window_id: string | null;
  attempt_type: 'new_item' | 'resume' | 'player_start';
  reason_code: string;
  details_json: string | null;
}

export interface PointsLedgerEntry {
  id: string;
  event_key: string;
  event_type: string;
  points_delta: number;
  source_window_id: string | null;
  created_at_utc_ms: number;
  metadata_json: string | null;
}

export interface ClockAuditEvent {
  id: string;
  event_at_utc_ms: number;
  boot_count: number;
  wall_utc_ms: number;
  elapsed_realtime_ms: number;
  event_type: string;
  delta_ms: number | null;
  details_json: string | null;
}

