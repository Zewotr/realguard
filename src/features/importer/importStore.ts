import { create } from 'zustand';
import { ReviewMediaItem } from './importerService';

interface ImportState {
  pendingReviewItems: ReviewMediaItem[];
  setPendingReviewItems: (items: ReviewMediaItem[]) => void;
  toggleItemIncluded: (id: string) => void;
  clearPendingItems: () => void;
}

export const useImportStore = create<ImportState>((set) => ({
  pendingReviewItems: [],
  setPendingReviewItems: (items) => set({ pendingReviewItems: items }),
  toggleItemIncluded: (id) =>
    set((state) => ({
      pendingReviewItems: state.pendingReviewItems.map((item) =>
        item.id === id ? { ...item, included: !item.included } : item
      ),
    })),
  clearPendingItems: () => set({ pendingReviewItems: [] }),
}));

