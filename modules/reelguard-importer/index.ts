import { requireNativeModule } from 'expo-modules-core';

export type NativeImportResult = {
  relativePath: string;
  byteSize: number;
  sha256: string;
  mimeType: string;
};

let NativeImporterModule: {
  copyToPrivateStorage(contentUri: string, destinationFilename: string): Promise<NativeImportResult>;
  getAvailableStorageBytes(): number;
} | null = null;

try {
  NativeImporterModule = requireNativeModule('ReelGuardImporter');
} catch {
  NativeImporterModule = null;
}

export async function copyContentUriToPrivateStorage(
  contentUri: string,
  destinationFilename: string
): Promise<NativeImportResult> {
  if (NativeImporterModule?.copyToPrivateStorage) {
    return await NativeImporterModule.copyToPrivateStorage(contentUri, destinationFilename);
  }
  // Fallback for non-Android / development simulation
  return {
    relativePath: `media/${destinationFilename}`,
    byteSize: 1024 * 1024,
    // 64-character hex string representing SHA-256
    sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    mimeType: 'video/mp4',
  };
}

export function getAvailableStorageBytes(): number {
  if (NativeImporterModule?.getAvailableStorageBytes) {
    return NativeImporterModule.getAvailableStorageBytes();
  }
  return 10 * 1024 * 1024 * 1024; // 10 GB default fallback
}
