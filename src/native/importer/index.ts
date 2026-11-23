import {
  copyContentUriToPrivateStorage,
  getAvailableStorageBytes,
  NativeImportResult,
  takePersistablePermission,
  scanFolderForVideos,
  deleteFileOrUri,
  ScannedVideoFile,
} from 'modules/reelguard-importer';
import {
  ImportSource,
  PrivateStorageMedia,
  StoragePreflightResult,
} from './types';

// Minimum safety buffer required beyond the file size (100 MB per SRS Section 4.1)
export const STORAGE_SAFETY_BUFFER_BYTES = 100 * 1024 * 1024;

/**
 * Preflights available disk space before initiating an import.
 */
export function preflightStorage(estimatedFileSizeBytes: number): StoragePreflightResult {
  const availableBytes = getAvailableStorageBytes();
  const requiredBytes = estimatedFileSizeBytes + STORAGE_SAFETY_BUFFER_BYTES;
  return {
    hasSufficientSpace: availableBytes >= requiredBytes,
    requiredBytes,
    availableBytes,
    safetyBufferBytes: STORAGE_SAFETY_BUFFER_BYTES,
  };
}

/**
 * Streams media from Android Storage Access Framework content:// URI directly to app-private storage.
 * Calculates SHA-256 on the fly in native code without reading whole file into JavaScript.
 */
export async function importMediaToPrivateStorage(
  source: ImportSource,
  uniqueMediaId: string
): Promise<PrivateStorageMedia> {
  const extension = source.originalFileName.includes('.')
    ? source.originalFileName.split('.').pop()
    : 'mp4';
  const targetFilename = `${uniqueMediaId}.${extension}`;

  // Preflight space if estimate is provided
  if (source.approximateSizeBytes && source.approximateSizeBytes > 0) {
    const preflight = preflightStorage(source.approximateSizeBytes);
    if (!preflight.hasSufficientSpace) {
      throw new Error(
        `Insufficient storage space: need ${preflight.requiredBytes} bytes, only ${preflight.availableBytes} bytes available.`
      );
    }
  }

  const nativeResult: NativeImportResult = await copyContentUriToPrivateStorage(
    source.contentUri,
    targetFilename
  );

  return {
    relativePath: nativeResult.relativePath,
    byteSize: nativeResult.byteSize,
    sha256: nativeResult.sha256,
    mimeType: nativeResult.mimeType || source.mimeType || 'video/mp4',
    importedAtUtcMs: Date.now(),
  };
}

export {
  copyContentUriToPrivateStorage,
  getAvailableStorageBytes,
  takePersistablePermission,
  scanFolderForVideos,
  deleteFileOrUri,
  getVideoDurationMs,
} from 'modules/reelguard-importer';
export type { ScannedVideoFile } from 'modules/reelguard-importer';
export * from './types';
