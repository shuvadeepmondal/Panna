/**
 * Reactive view of the document library.
 *
 * One store holds everything the sidebar panel and the library routes
 * render, so a folder created in one place is a folder everywhere. Every
 * command writes through the storage layer first and then re-reads it, so
 * what is on screen is always what is actually saved.
 */

import { create } from "zustand";
import {
  createDocument,
  createFolder,
  deleteFolder,
  duplicateDocument,
  fetchLibrary,
  moveDocument,
  purgeDocument,
  renameDocument,
  renameFolder,
  restoreDocument,
  setFavorite,
  setPinned,
  sortDocuments,
  trashDocument,
  type Folder,
  type LibraryDocument,
} from "./documents";

/** `idle` is only ever seen before the first load is kicked off. */
export type LibraryStatus = "idle" | "loading" | "ready" | "error";

const SAVE_FAILED_NOTICE =
  "That change couldn’t be saved on this device. Please try again.";

interface LibraryState {
  status: LibraryStatus;
  folders: Folder[];
  documents: LibraryDocument[];
  /** Set when a change could not be written, cleared by the next one. */
  notice: string | null;
  load: () => Promise<void>;
  dismissNotice: () => void;
  createFolder: (name: string) => Promise<void>;
  renameFolder: (id: string, name: string) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;
  createDocument: (folderId: string | null) => Promise<string | null>;
  /**
   * Folds one already-written change into the list in place. The editor
   * calls it after a save commits, so the library beside it shows the new
   * title and date without waiting for a full re-read.
   */
  patchDocument: (
    id: string,
    patch: Partial<Pick<LibraryDocument, "title" | "content" | "updatedAt">>,
  ) => void;
  renameDocument: (id: string, title: string) => Promise<void>;
  moveDocument: (id: string, folderId: string | null) => Promise<void>;
  setFavorite: (id: string, value: boolean) => Promise<void>;
  setPinned: (id: string, value: boolean) => Promise<void>;
  duplicateDocument: (id: string) => Promise<void>;
  trashDocument: (id: string) => Promise<void>;
  restoreDocument: (id: string) => Promise<void>;
  purgeDocument: (id: string) => Promise<void>;
}

export const useLibraryStore = create<LibraryState>((set) => {
  const refresh = async () => {
    const data = await fetchLibrary();
    set({ folders: data.folders, documents: data.documents, status: "ready" });
  };

  /** Writes one change, then re-reads so the views stay truthful. */
  const run = async (command: () => Promise<unknown>) => {
    try {
      await command();
      await refresh();
      set({ notice: null });
    } catch {
      set({ notice: SAVE_FAILED_NOTICE });
    }
  };

  return {
    status: "idle",
    folders: [],
    documents: [],
    notice: null,

    load: async () => {
      set({ status: "loading", notice: null });
      try {
        await refresh();
      } catch {
        set({ status: "error" });
      }
    },

    dismissNotice: () => set({ notice: null }),

    createFolder: (name) => run(() => createFolder(name)),

    renameFolder: (id, name) => run(() => renameFolder(id, name)),

    deleteFolder: (id) => run(() => deleteFolder(id)),

    createDocument: async (folderId) => {
      try {
        const document = await createDocument({ folderId });
        await refresh();
        set({ notice: null });
        return document.id;
      } catch {
        set({ notice: SAVE_FAILED_NOTICE });
        return null;
      }
    },

    patchDocument: (id, patch) =>
      set((state) => {
        const index = state.documents.findIndex(
          (document) => document.id === id,
        );
        // Not in the list yet (or already gone): nothing to fold in.
        if (index === -1) return {};

        const documents = state.documents.slice();
        documents[index] = { ...documents[index], ...patch };
        // The edit date moved, so the ordering may have too.
        return { documents: sortDocuments(documents) };
      }),

    renameDocument: (id, title) => run(() => renameDocument(id, title)),

    moveDocument: (id, folderId) => run(() => moveDocument(id, folderId)),

    setFavorite: (id, value) => run(() => setFavorite(id, value)),

    setPinned: (id, value) => run(() => setPinned(id, value)),

    duplicateDocument: (id) => run(() => duplicateDocument(id)),

    trashDocument: (id) => run(() => trashDocument(id)),

    restoreDocument: (id) => run(() => restoreDocument(id)),

    purgeDocument: (id) => run(() => purgeDocument(id)),
  };
});
