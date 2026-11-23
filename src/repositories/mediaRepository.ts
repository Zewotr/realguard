import { IDatabase } from '../db/types';
import { MediaFolder, MediaItem, MediaSeason, MediaSeries } from './types';

export interface GetMediaOptions {
  kind?: 'movie' | 'episode';
  isFavorite?: boolean;
  folderId?: string;
  seriesId?: string;
  seasonId?: string;
  includeDeleted?: boolean;
}

export class MediaRepository {
  constructor(private db: IDatabase) {}

  async getMediaItems(options?: GetMediaOptions): Promise<MediaItem[]> {
    let sql = 'SELECT * FROM media_items WHERE 1=1';
    const params: any[] = [];

    if (!options?.includeDeleted) {
      sql += ' AND deleted_at_utc_ms IS NULL';
    }

    if (options?.kind) {
      sql += ' AND kind = ?';
      params.push(options.kind);
    }

    if (options?.folderId) {
      sql += ' AND folder_id = ?';
      params.push(options.folderId);
    }

    if (options?.seriesId) {
      sql += ' AND series_id = ?';
      params.push(options.seriesId);
    }

    if (options?.seasonId) {
      sql += ' AND season_id = ?';
      params.push(options.seasonId);
    }

    sql += ' ORDER BY imported_at_utc_ms DESC;';

    return this.db.getAllAsync<MediaItem>(sql, ...params);
  }

  async getMediaItemById(id: string): Promise<MediaItem | null> {
    return this.db.getFirstAsync<MediaItem>(
      'SELECT * FROM media_items WHERE id = ?;',
      id
    );
  }

  async createMediaItem(item: Omit<MediaItem, 'imported_at_utc_ms'>): Promise<MediaItem> {
    const now = Date.now();
    const created: MediaItem = {
      ...item,
      imported_at_utc_ms: now,
    };

    await this.db.runAsync(
      `INSERT INTO media_items (
        id, kind, title, series_id, season_id, episode_number, folder_id,
        storage_key, source_filename, mime_type, file_extension, file_size_bytes,
        sha256, duration_ms, artwork_storage_key, playback_position_ms,
        is_favorite, import_status, imported_at_utc_ms, last_played_at_utc_ms, deleted_at_utc_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      created.id,
      created.kind,
      created.title,
      created.series_id,
      created.season_id,
      created.episode_number,
      created.folder_id,
      created.storage_key,
      created.source_filename,
      created.mime_type,
      created.file_extension,
      created.file_size_bytes,
      created.sha256,
      created.duration_ms,
      created.artwork_storage_key,
      created.playback_position_ms,
      created.is_favorite,
      created.import_status,
      created.imported_at_utc_ms,
      created.last_played_at_utc_ms,
      created.deleted_at_utc_ms
    );

    return created;
  }

  async updatePlaybackPosition(id: string, positionMs: number): Promise<void> {
    const now = Date.now();
    await this.db.runAsync(
      'UPDATE media_items SET playback_position_ms = ?, last_played_at_utc_ms = ? WHERE id = ?;',
      positionMs,
      now,
      id
    );
  }

  async softDeleteMediaItem(id: string): Promise<void> {
    const now = Date.now();
    await this.db.runAsync(
      'UPDATE media_items SET deleted_at_utc_ms = ?, import_status = ? WHERE id = ?;',
      now,
      'deleted',
      id
    );
  }

  async toggleFavorite(id: string): Promise<boolean> {
    const item = await this.getMediaItemById(id);
    if (!item) return false;

    const nextState = item.is_favorite ? 0 : 1;
    await this.db.runAsync(
      'UPDATE media_items SET is_favorite = ? WHERE id = ?;',
      nextState,
      id
    );
    return nextState === 1;
  }

  // Folders
  async getFolders(): Promise<MediaFolder[]> {
    return this.db.getAllAsync<MediaFolder>(
      'SELECT * FROM media_folders ORDER BY sort_order ASC, name ASC;'
    );
  }

  async createFolder(folder: Omit<MediaFolder, 'created_at_utc_ms' | 'updated_at_utc_ms'>): Promise<MediaFolder> {
    const now = Date.now();
    const created: MediaFolder = {
      ...folder,
      created_at_utc_ms: now,
      updated_at_utc_ms: now,
    };

    await this.db.runAsync(
      `INSERT INTO media_folders (
        id, parent_folder_id, name, origin, sort_order, created_at_utc_ms, updated_at_utc_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
      created.id,
      created.parent_folder_id,
      created.name,
      created.origin,
      created.sort_order,
      created.created_at_utc_ms,
      created.updated_at_utc_ms
    );

    return created;
  }

  async removeFolder(folderId: string): Promise<void> {
    const now = Date.now();
    await this.db.runAsync(
      'UPDATE media_items SET deleted_at_utc_ms = ?, import_status = ?, folder_id = ? WHERE folder_id = ?;',
      now,
      'deleted',
      null,
      folderId
    );
    await this.db.runAsync(
      'DELETE FROM media_folders WHERE id = ?;',
      folderId
    );
  }

  // Series
  async getSeries(): Promise<MediaSeries[]> {
    return this.db.getAllAsync<MediaSeries>(
      'SELECT * FROM media_series ORDER BY title ASC;'
    );
  }

  async createSeries(series: Omit<MediaSeries, 'created_at_utc_ms' | 'updated_at_utc_ms'>): Promise<MediaSeries> {
    const now = Date.now();
    const created: MediaSeries = {
      ...series,
      created_at_utc_ms: now,
      updated_at_utc_ms: now,
    };

    await this.db.runAsync(
      `INSERT INTO media_series (
        id, title, description, artwork_storage_key, release_year, created_at_utc_ms, updated_at_utc_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
      created.id,
      created.title,
      created.description,
      created.artwork_storage_key,
      created.release_year,
      created.created_at_utc_ms,
      created.updated_at_utc_ms
    );

    return created;
  }

  // Seasons
  async getSeasons(seriesId: string): Promise<MediaSeason[]> {
    return this.db.getAllAsync<MediaSeason>(
      'SELECT * FROM media_seasons WHERE series_id = ? ORDER BY season_number ASC;',
      seriesId
    );
  }

  async createSeason(season: Omit<MediaSeason, 'created_at_utc_ms'>): Promise<MediaSeason> {
    const now = Date.now();
    const created: MediaSeason = {
      ...season,
      created_at_utc_ms: now,
    };

    await this.db.runAsync(
      `INSERT INTO media_seasons (
        id, series_id, season_number, title, created_at_utc_ms
      ) VALUES (?, ?, ?, ?, ?);`,
      created.id,
      created.series_id,
      created.season_number,
      created.title,
      created.created_at_utc_ms
    );

    return created;
  }
}

