import { MockDatabase } from '../../db/mockDatabase';
import { BlockedAttemptsRepository } from '../blockedAttemptsRepository';
import { DailyWindowRepository } from '../dailyWindowRepository';
import { FlexPassRepository } from '../flexPassRepository';
import { MediaRepository } from '../mediaRepository';
import { PointsLedgerRepository } from '../pointsLedgerRepository';
import { SettingsRepository } from '../settingsRepository';

describe('Repository Layer', () => {
  let db: MockDatabase;

  beforeEach(() => {
    db = new MockDatabase();
  });

  describe('SettingsRepository', () => {
    it('returns null and false before onboarding', async () => {
      const repo = new SettingsRepository(db);
      expect(await repo.getSettings()).toBeNull();
      expect(await repo.isOnboardingCompleted()).toBe(false);
    });

    it('creates and retrieves initial settings', async () => {
      const repo = new SettingsRepository(db);
      const settings = await repo.createSettings({
        resetMinuteOfDay: 120, // 02:00 AM
        timeZoneId: 'America/New_York',
        theme: 'light',
      });

      expect(settings.reset_minute_of_day).toBe(120);
      expect(settings.time_zone_id).toBe('America/New_York');
      expect(await repo.isOnboardingCompleted()).toBe(true);
    });

    it('updates pending rules and applies them', async () => {
      const repo = new SettingsRepository(db);
      await repo.createSettings({
        resetMinuteOfDay: 0,
        timeZoneId: 'UTC',
      });

      await repo.setPendingRules(180, 'Europe/London');
      const intermediate = await repo.getSettings();
      expect(intermediate?.reset_minute_of_day).toBe(0);
      expect(intermediate?.pending_reset_minute_of_day).toBe(180);
      expect(intermediate?.pending_time_zone_id).toBe('Europe/London');

      await repo.applyPendingRules();
      const updated = await repo.getSettings();
      expect(updated?.reset_minute_of_day).toBe(180);
      expect(updated?.time_zone_id).toBe('Europe/London');
      expect(updated?.pending_reset_minute_of_day).toBeNull();
    });
  });

  describe('PointsLedgerRepository', () => {
    it('idempotently awards XP and prevents duplicate event keys', async () => {
      const repo = new PointsLedgerRepository(db);

      const firstResult = await repo.recordPointsEvent({
        event_key: 'window_eval_2026-11-18',
        event_type: 'compliant_day',
        points_delta: 25,
        source_window_id: 'win_1',
        metadata_json: null,
      });
      expect(firstResult).toBe(true);

      const secondResult = await repo.recordPointsEvent({
        event_key: 'window_eval_2026-11-18',
        event_type: 'compliant_day',
        points_delta: 25,
        source_window_id: 'win_1',
        metadata_json: null,
      });
      expect(secondResult).toBe(false);

      expect(await repo.getTotalXp()).toBe(25);
    });
  });

  describe('FlexPassRepository', () => {
    it('manages monthly pass and active state', async () => {
      const repo = new FlexPassRepository(db);
      const now = 1700000000000;
      const pass = await repo.createPass({
        id: 'pass_2026-11',
        month_key: '2026-11',
        time_zone_id: 'America/New_York',
        activated_at_utc_ms: now,
        expires_at_utc_ms: now + 86400000,
        status: 'active',
      });

      expect(pass.month_key).toBe('2026-11');
      const active = await repo.getActivePass(now + 1000);
      expect(active?.id).toBe('pass_2026-11');

      await repo.expirePass('pass_2026-11');
      const expired = await repo.getActivePass(now + 1000);
      expect(expired).toBeNull();
    });
  });

  describe('MediaRepository', () => {
    it('creates, queries, and soft-deletes media items', async () => {
      const repo = new MediaRepository(db);

      const item = await repo.createMediaItem({
        id: 'm1',
        kind: 'movie',
        title: 'Arrival',
        series_id: null,
        season_id: null,
        episode_number: null,
        folder_id: null,
        storage_key: 'media/arrival.mp4',
        source_filename: 'Arrival.2016.mp4',
        mime_type: 'video/mp4',
        file_extension: 'mp4',
        file_size_bytes: 2000000000,
        sha256: 'abc123hash',
        duration_ms: 6960000,
        artwork_storage_key: null,
        playback_position_ms: 0,
        is_favorite: 0,
        import_status: 'ready',
        last_played_at_utc_ms: null,
        deleted_at_utc_ms: null,
      });

      expect(item.title).toBe('Arrival');

      await repo.updatePlaybackPosition('m1', 120000);
      await repo.toggleFavorite('m1');

      await repo.softDeleteMediaItem('m1');
      const activeItems = await repo.getMediaItems({ includeDeleted: false });
      expect(activeItems.length).toBe(0);
    });

    it('creates and removes a folder and its media items', async () => {
      const repo = new MediaRepository(db);
      const folder = await repo.createFolder({
        id: 'f1',
        parent_folder_id: null,
        name: 'Sci-Fi Collection',
        origin: 'imported',
        sort_order: 0,
      });
      expect(folder.name).toBe('Sci-Fi Collection');

      await repo.createMediaItem({
        id: 'm_f1',
        kind: 'movie',
        title: 'Interstellar',
        series_id: null,
        season_id: null,
        episode_number: null,
        folder_id: 'f1',
        storage_key: 'file:///storage/interstellar.mp4',
        source_filename: 'interstellar.mp4',
        mime_type: 'video/mp4',
        file_extension: 'mp4',
        file_size_bytes: 500000000,
        sha256: 'abc1234',
        duration_ms: 7200000,
        artwork_storage_key: null,
        playback_position_ms: 0,
        is_favorite: 0,
        import_status: 'ready',
        last_played_at_utc_ms: null,
        deleted_at_utc_ms: null,
      });

      const foldersBefore = await repo.getFolders();
      expect(foldersBefore.length).toBe(1);

      await repo.removeFolder('f1');
      const foldersAfter = await repo.getFolders();
      expect(foldersAfter.length).toBe(0);

      const itemsAfter = await repo.getMediaItems({ folderId: 'f1', includeDeleted: false });
      expect(itemsAfter.length).toBe(0);
    });
  });

  describe('BlockedAttemptsRepository', () => {
    it('records blocked attempts and counts them', async () => {
      const repo = new BlockedAttemptsRepository(db);
      await repo.recordBlockedAttempt({
        media_item_id: 'm2',
        attempted_at_utc_ms: Date.now(),
        daily_window_id: 'w1',
        attempt_type: 'new_item',
        reason_code: 'different_item_blocked',
        details_json: null,
      });

      const list = await repo.getBlockedAttempts();
      expect(list.length).toBe(1);
      expect(list[0].reason_code).toBe('different_item_blocked');
      expect(await repo.getBlockedAttemptsCount()).toBe(1);
    });
  });

  describe('DailyWindowRepository', () => {
    it('creates and retrieves daily window', async () => {
      const repo = new DailyWindowRepository(db);
      const win = await repo.createWindow({
        id: 'win_1',
        window_start_utc_ms: 1000,
        window_end_utc_ms: 2000,
        local_date_key: '2026-11-18',
        time_zone_id: 'UTC',
        reset_minute_of_day: 0,
        consumed_media_id: null,
        pending_media_id: null,
        pending_expires_at_utc_ms: null,
        used_playback_ms: 0,
        status: 'active',
        compliant_evaluated_at_utc_ms: null,
      });

      expect(win.id).toBe('win_1');
      const latest = await repo.getLatestWindow();
      expect(latest?.id).toBe('win_1');
    });
  });
});

