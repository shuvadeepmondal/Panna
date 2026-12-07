"use client";

import { useEffect, useMemo } from "react";
import { useLibraryStore } from "../../lib/library-store";
import type { LibraryDocument } from "../../lib/documents";

export interface NavCounts {
  favorites: number;
  trash: number;
}

/**
 * The sidebar's Favorites and Trash badges, counted straight from the
 * library store — the same Dexie-backed list every other view renders —
 * so a star, a trash or a restore flips the number in the same tick.
 *
 * Permanently deleted documents leave the store entirely, so they can
 * never be counted; a trashed document counts only as trash, never as a
 * favourite. The first visit kicks off the one load the counts need.
 */
export function useNavCounts(): NavCounts {
  const status = useLibraryStore((state) => state.status);
  const documents = useLibraryStore((state) => state.documents);
  const load = useLibraryStore((state) => state.load);

  useEffect(() => {
    if (status === "idle") void load();
  }, [status, load]);

  return useMemo(() => countNavDocuments(documents), [documents]);
}

/** Pure tally, kept separate so the rule is testable without a browser. */
export function countNavDocuments(
  documents: Pick<LibraryDocument, "deletedAt" | "favorite">[],
): NavCounts {
  let favorites = 0;
  let trash = 0;

  for (const document of documents) {
    if (document.deletedAt !== null) {
      trash += 1;
    } else if (document.favorite) {
      favorites += 1;
    }
  }

  return { favorites, trash };
}
