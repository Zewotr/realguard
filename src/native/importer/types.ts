export type ImportSource = {
  contentUri: string;
  originalFileName: string;
  mimeType: string;
  approximateSizeBytes?: number;
};

export type PrivateStorageMedia = {
  relativePath: string;
  byteSize: number;
  sha256: string;
  mimeType: string;
  importedAtUtcMs: number;
};

export type StoragePreflightResult = {
  hasSufficientSpace: boolean;
  requiredBytes: number;
  availableBytes: number;
  safetyBufferBytes: number;
};

