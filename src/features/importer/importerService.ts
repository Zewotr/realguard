import * as DocumentPicker from 'expo-document-picker';
import {
  copyContentUriToPrivateStorage,
  getAvailableStorageBytes,
} from '../../native/importer';
import { MediaRepository } from '../../repositories/mediaRepository';
import { MediaItem } from '../../repositories/types';
import { parseFilenameMetadata, ParsedMediaMetadata } from './metadataParser';

export interface PickedMediaFile {
  uri: string;
  name: string;
  size: number;
  mimeType: string;
}

export interface ReviewMediaItem {
  id: string;
  file: PickedMediaFile;
  metadata: ParsedMediaMetadata;
  isDuplicate: boolean;
  duplicateTitle?: string;
  included: boolean;
}

export interface PreflightResult {
  items: ReviewMediaItem[];
  totalBytes: number;
  availableBytes: number;
  hasEnoughStorage: boolean;
}

export interface ImportProgress {
  currentFileIndex: number;
  totalFiles: number;
  currentFileName: string;
  copiedBytes: number;
  totalBytes: number;
  overallRatio: number;
}

export class ImporterService {
  constructor(private mediaRepo: MediaRepository) {}

  /**
   * Prompts the user with the Android Document Picker for video files.
   */
  async pickVideoFiles(): Promise<PickedMediaFile[]> {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['video/*'],
        multiple: true,
        copyToCacheDirectory: false,
      });

      if (result.canceled || !result.assets) {
        return [];
      }

      return result.assets.map((asset) => ({
        uri: asset.uri,
        name: asset.name,
        size: asset.size || 0,
        mimeType: asset.mimeType || 'video/mp4',
      }));
    } catch (error) {
      console.error('Error launching document picker:', error);
      return [];
    }
  }

  /**
   * Preflights selected files: parses metadata, detects duplicates, checks disk capacity.
   */
  async preflightSelectedFiles(files: PickedMediaFile[]): Promise<PreflightResult> {
    const existingItems = await this.mediaRepo.getMediaItems({ includeDeleted: false });
    const existingByFilename = new Map<string, MediaItem>();
    existingItems.forEach((item) => {
      existingByFilename.set(item.source_filename.toLowerCase(), item);
    });

    const availableBytes = getAvailableStorageBytes();
    let totalBytes = 0;

    const items: ReviewMediaItem[] = files.map((file, idx) => {
      totalBytes += file.size;
      const metadata = parseFilenameMetadata(file.name);
      const existing = existingByFilename.get(file.name.toLowerCase());
      const isDuplicate = existing !== undefined;

      return {
        id: `prep_${idx}_${Date.now()}`,
        file,
        metadata,
        isDuplicate,
        duplicateTitle: existing?.title,
        included: !isDuplicate, // Exclude duplicates by default
      };
    });

    // 100 MB safety buffer per SRS
    const safetyBufferBytes = 100 * 1024 * 1024;
    const hasEnoughStorage = availableBytes >= totalBytes + safetyBufferBytes;

    return {
      items,
      totalBytes,
      availableBytes,
      hasEnoughStorage,
    };
  }

  /**
   * Executes the streaming import of selected items into app-private storage.
   */
  async executeImport(
    items: ReviewMediaItem[],
    onProgress?: (progress: ImportProgress) => void,
    isCancelled?: () => boolean
  ): Promise<{ importedCount: number; failedCount: number }> {
    const activeItems = items.filter((item) => item.included);
    let importedCount = 0;
    let failedCount = 0;

    const totalBytes = activeItems.reduce((acc, it) => acc + it.file.size, 0);
    let cumulativeBytesCopied = 0;

    for (let i = 0; i < activeItems.length; i++) {
      if (isCancelled && isCancelled()) {
        break;
      }

      const reviewItem = activeItems[i];
      const { file, metadata } = reviewItem;

      onProgress?.({
        currentFileIndex: i + 1,
        totalFiles: activeItems.length,
        currentFileName: file.name,
        copiedBytes: cumulativeBytesCopied,
        totalBytes,
        overallRatio: totalBytes > 0 ? cumulativeBytesCopied / totalBytes : 0,
      });

      try {
        const ext = file.name.split('.').pop() || 'mp4';
        const destinationFilename = `media_${Date.now()}_${i}.${ext}`;

        // 1. Native 64KB streaming copy with on-the-fly SHA-256
        const copyResult = await copyContentUriToPrivateStorage(
          file.uri,
          destinationFilename
        );

        // 2. Duplicate checksum verification
        const existingChecksums = await this.mediaRepo.getMediaItems();
        const duplicateSha = existingChecksums.find((it) => it.sha256 === copyResult.sha256);
        if (duplicateSha) {
          failedCount++;
          continue;
        }

        // 3. Link Series / Season if episode
        let seriesId: string | null = null;
        let seasonId: string | null = null;

        if (metadata.kind === 'episode' && metadata.seriesTitle) {
          const seriesList = await this.mediaRepo.getSeries();
          let series = seriesList.find(
            (s) => s.title.toLowerCase() === metadata.seriesTitle!.toLowerCase()
          );

          if (!series) {
            series = await this.mediaRepo.createSeries({
              id: `series_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              title: metadata.seriesTitle,
              description: null,
              artwork_storage_key: null,
              release_year: metadata.releaseYear || null,
            });
          }
          seriesId = series.id;

          const seasonNum = metadata.seasonNumber || 1;
          const seasons = await this.mediaRepo.getSeasons(seriesId);
          let season = seasons.find((s) => s.season_number === seasonNum);

          if (!season) {
            season = await this.mediaRepo.createSeason({
              id: `season_${seriesId}_${seasonNum}`,
              series_id: seriesId,
              season_number: seasonNum,
              title: `Season ${seasonNum}`,
            });
          }
          seasonId = season.id;
        }

        // 4. Create Media Item in SQLite
        const itemId = `media_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
        await this.mediaRepo.createMediaItem({
          id: itemId,
          kind: metadata.kind,
          title: metadata.title,
          series_id: seriesId,
          season_id: seasonId,
          episode_number: metadata.episodeNumber || null,
          folder_id: null,
          storage_key: copyResult.relativePath,
          source_filename: file.name,
          mime_type: copyResult.mimeType || file.mimeType,
          file_extension: ext,
          file_size_bytes: copyResult.byteSize,
          sha256: copyResult.sha256,
          duration_ms: null, // Populated upon first playback probe
          artwork_storage_key: null,
          playback_position_ms: 0,
          is_favorite: 0,
          import_status: 'ready',
          last_played_at_utc_ms: null,
          deleted_at_utc_ms: null,
        });

        cumulativeBytesCopied += file.size;
        importedCount++;
      } catch (err) {
        console.error(`Failed to import file ${file.name}:`, err);
        failedCount++;
      }
    }

    return { importedCount, failedCount };
  }
}
