/**
 * Whether the search box is on screen.
 *
 * Kept apart from the dialog itself so every Search button — sidebar, app
 * bar, bottom bar, library header — opens the same one instance.
 */

import { create } from "zustand";

interface SearchState {
  open: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  toggleSearch: () => void;
}

export const useSearchStore = create<SearchState>((set) => ({
  open: false,
  openSearch: () => set({ open: true }),
  closeSearch: () => set({ open: false }),
  toggleSearch: () => set((state) => ({ open: !state.open })),
}));
