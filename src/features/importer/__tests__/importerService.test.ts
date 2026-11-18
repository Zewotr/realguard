import { MockDatabase } from '../../../db/mockDatabase';
import { MediaRepository } from '../../../repositories/mediaRepository';
import { ImporterService, PickedMediaFile } from '../importerService';

describe('ImporterService', () => {
  let db: MockDatabase;
  let mediaRepo: MediaRepository;
  let service: ImporterService;

  beforeEach(() => {
    db = new MockDatabase();
    mediaRepo = new MediaRepository(db);
    service = new ImporterService(mediaRepo);
  });

  describe('preflightSelectedFiles', () => {
    it('preflights files and flags duplicates', async () => {
      // Seed an existing movie
      await mediaRepo.createMediaItem({
        id: 'existing_1',
        kind: 'movie',
        title: 'Existing Film',
        series_id: null,
        season_id: null,
        episode_number: null,
        folder_id: null,
        storage_key: 'media/film.mp4',
        source_filename: 'duplicate_test.mp4',
        mime_type: 'video/mp4',
        file_extension: 'mp4',
        file_size_bytes: 500000000,
        sha256: 'hash123',
        duration_ms: null,
        artwork_storage_key: null,
        playback_position_ms: 0,
        is_favorite: 0,
        import_status: 'ready',
        last_played_at_utc_ms: null,
        deleted_at_utc_ms: null,
      });

      const files: PickedMediaFile[] = [
        {
          uri: 'content://media/1',
          name: 'duplicate_test.mp4',
          size: 500000000,
          mimeType: 'video/mp4',
        },
        {
          uri: 'content://media/2',
          name: 'Arrival.2016.mp4',
          size: 1500000000,
          mimeType: 'video/mp4',
        },
      ];

      const preflight = await service.preflightSelectedFiles(files);
      expect(preflight.items.length).toBe(2);
      expect(preflight.items[0].isDuplicate).toBe(true);
      expect(preflight.items[0].included).toBe(false);
      expect(preflight.items[1].isDuplicate).toBe(false);
      expect(preflight.items[1].included).toBe(true);
      expect(preflight.hasEnoughStorage).toBe(true);
    });
  });

  describe('executeImport', () => {
    it('imports movie and episode, creating series and season hierarchies', async () => {
      const files: PickedMediaFile[] = [
        {
          uri: 'content://media/1',
          name: 'Inception.2010.mp4',
          size: 1000000,
          mimeType: 'video/mp4',
        },
        {
          uri: 'content://media/2',
          name: 'The.Wire.S01E01.mp4',
          size: 1000000,
          mimeType: 'video/mp4',
        },
      ];

      const preflight = await service.preflightSelectedFiles(files);
      const progressEvents: any[] = [];

      const result = await service.executeImport(preflight.items, (p) => {
        progressEvents.push(p);
      });

      expect(result.importedCount).toBe(2);
      expect(result.failedCount).toBe(0);
      expect(progressEvents.length).toBeGreaterThanOrEqual(2);

      // Verify database state
      const items = await mediaRepo.getMediaItems();
      expect(items.length).toBe(2);

      const movie = items.find((i) => i.kind === 'movie');
      expect(movie?.title).toBe('Inception');

      const episode = items.find((i) => i.kind === 'episode');
      expect(episode?.title).toContain('The Wire');
      expect(episode?.series_id).toBeTruthy();
      expect(episode?.season_id).toBeTruthy();

      const series = await mediaRepo.getSeries();
      expect(series.length).toBe(1);
      expect(series[0].title).toBe('The Wire');

      const seasons = await mediaRepo.getSeasons(series[0].id);
      expect(seasons.length).toBe(1);
      expect(seasons[0].season_number).toBe(1);
    });
  });
});

