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
