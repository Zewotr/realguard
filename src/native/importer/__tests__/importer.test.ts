import {
  preflightStorage,
  importMediaToPrivateStorage,
  STORAGE_SAFETY_BUFFER_BYTES,
} from '../index';
import { ImportSource } from '../types';

describe('ReelGuard Native Importer & Private Storage Copy Tests', () => {
  it('correctly calculates storage preflight with 100MB safety buffer', () => {
    const fileSizeBytes = 500 * 1024 * 1024; // 500 MB
    const preflight = preflightStorage(fileSizeBytes);

    expect(preflight.safetyBufferBytes).toBe(STORAGE_SAFETY_BUFFER_BYTES);
    expect(preflight.requiredBytes).toBe(fileSizeBytes + STORAGE_SAFETY_BUFFER_BYTES);
    expect(preflight.availableBytes).toBeGreaterThan(0);
    expect(preflight.hasSufficientSpace).toBe(true);
  });

  it('rejects import if file size exceeds available disk space with buffer', async () => {
    const hugeSizeBytes = 100 * 1024 * 1024 * 1024 * 1024; // 100 TB (exceeds available storage)
    const source: ImportSource = {
      contentUri: 'content://com.android.providers.media.documents/document/video%3A123',
      originalFileName: 'feature_film.mp4',
      mimeType: 'video/mp4',
      approximateSizeBytes: hugeSizeBytes,
    };

    await expect(
      importMediaToPrivateStorage(source, 'film-uuid-001')
    ).rejects.toThrow(/Insufficient storage space/);
  });

  it('copies file to app-private storage, preserves relative path and returns SHA-256', async () => {
    const source: ImportSource = {
      contentUri: 'content://com.android.providers.media.documents/document/video%3A456',
      originalFileName: 'episode_01.mkv',
      mimeType: 'video/x-matroska',
      approximateSizeBytes: 50 * 1024 * 1024,
    };

    const result = await importMediaToPrivateStorage(source, 'episode-uuid-999');

    expect(result.relativePath).toBe('media/episode-uuid-999.mkv');
    expect(result.byteSize).toBeGreaterThan(0);
    expect(result.sha256).toBeDefined();
    expect(result.sha256.length).toBe(64); // SHA-256 hex string length
    expect(result.importedAtUtcMs).toBeGreaterThan(0);
  });
});

