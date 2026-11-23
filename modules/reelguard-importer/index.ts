import { requireOptionalNativeModule } from 'expo-modules-core';

export type NativeImportResult = {
  relativePath: string;
  byteSize: number;
  sha256: string;
  mimeType: string;
};

export type ScannedVideoFile = {
  uri: string;
  name: string;
  size: number;
  mimeType: string;
  durationMs?: number;
};

let NativeImporterModule: {
  copyToPrivateStorage(contentUri: string, destinationFilename: string): Promise<NativeImportResult>;
  getAvailableStorageBytes(): number;
  takePersistablePermission(uri: string): boolean;
  scanFolderForVideos(folderPathOrUri: string): Promise<ScannedVideoFile[]>;
  deleteFileOrUri(uriOrPath: string): boolean;
  getVideoDurationMs(uriOrPath: string): number;
} | null = null;

try {
  NativeImporterModule = requireOptionalNativeModule('ReelGuardImporter');
} catch {
  NativeImporterModule = null;
}

export function takePersistablePermission(uri: string): boolean {
  if (NativeImporterModule?.takePersistablePermission) {
    return NativeImporterModule.takePersistablePermission(uri);
  }
  return true;
}

export async function scanFolderForVideos(folderPathOrUri: string): Promise<ScannedVideoFile[]> {
  if (NativeImporterModule?.scanFolderForVideos) {
    return await NativeImporterModule.scanFolderForVideos(folderPathOrUri);
  }
  // Simulated fallback for test and non-Android environments
  return [
    {
      uri: `${folderPathOrUri}/sample_video_1.mp4`,
      name: 'sample_video_1.mp4',
      size: 50 * 1024 * 1024,
      mimeType: 'video/mp4',
    },
    {
      uri: `${folderPathOrUri}/sample_video_2.mp4`,
      name: 'sample_video_2.mp4',
      size: 75 * 1024 * 1024,
      mimeType: 'video/mp4',
    },
  ];
}

export function getVideoDurationMs(uriOrPath: string): number {
  if (NativeImporterModule?.getVideoDurationMs) {
    return NativeImporterModule.getVideoDurationMs(uriOrPath);
  }
  return 0;
}

export function deleteFileOrUri(uriOrPath: string): boolean {
  if (NativeImporterModule?.deleteFileOrUri) {
    return NativeImporterModule.deleteFileOrUri(uriOrPath);
  }
  return true;
}

export async function copyContentUriToPrivateStorage(
  contentUri: string,
  destinationFilename: string
): Promise<NativeImportResult> {
  if (NativeImporterModule?.copyToPrivateStorage) {
    return await NativeImporterModule.copyToPrivateStorage(contentUri, destinationFilename);
  }
  // Fallback for non-Android / development simulation
  const dummyHex = (destinationFilename + '0000000000000000000000000000000000000000000000000000000000000000')
    .slice(0, 64);
  return {
    relativePath: `media/${destinationFilename}`,
    byteSize: 1024 * 1024,
    sha256: dummyHex,
    mimeType: 'video/mp4',
  };
}

export function getAvailableStorageBytes(): number {
  if (NativeImporterModule?.getAvailableStorageBytes) {
    return NativeImporterModule.getAvailableStorageBytes();
  }
  return 10 * 1024 * 1024 * 1024; // 10 GB default fallback
}
