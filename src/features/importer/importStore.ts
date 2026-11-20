import { create } from 'zustand';
import { ReviewMediaItem } from './importerService';

interface ImportState {
  pendingReviewItems: ReviewMediaItem[];
  targetFolderName: string | null;
  setPendingReviewItems: (items: ReviewMediaItem[]) => void;
  setTargetFolderName: (name: string | null) => void;
  toggleItemIncluded: (id: string) => void;
  clearPendingItems: () => void;
}

export const useImportStore = create<ImportState>((set) => ({
  pendingReviewItems: [],
  targetFolderName: null,
  setPendingReviewItems: (items) => set({ pendingReviewItems: items }),
  setTargetFolderName: (name) => set({ targetFolderName: name }),
  toggleItemIncluded: (id) =>
    set((state) => ({
      pendingReviewItems: state.pendingReviewItems.map((item) =>
        item.id === id ? { ...item, included: !item.included } : item
      ),
    })),
  clearPendingItems: () => set({ pendingReviewItems: [], targetFolderName: null }),
}));

