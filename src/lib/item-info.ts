/**
 * The facts the Info panel shows about a document or a Quick Note.
 *
 * Three timestamps with strict rules attached: `createdAt` is written
 * once and never again, `updatedAt` moves only when the item's content
 * actually changes, and `lastSyncedAt` moves only when the server has
 * confirmed a sync of that exact record. Panna has no cloud sync today,
 * so every record's sync date honestly reads as "never synced" — this
 * module reports what storage holds and never invents the rest.
 *
 * Which of the five sync *states* an item is in (Synced, Pending,
 * Syncing, Failed, Offline) also depends on runtime signals — the
 * browser's connectivity and attempts in flight — so that derivation
 * lives in the sync module. Local saving (the autosave indicator) is a
 * separate idea from cloud synchronization and is deliberately kept in
 * its own section of the panel.
 */

import { format } from "date-fns";

/** Shown wherever a record has never been confirmed synced. */
export const NEVER_SYNCED_LABEL = "Not synced yet";

/**
 * Panna is local-first and single-author: there are no accounts, so every
 * item on this device was written by the person holding it.
 */
export const ITEM_CREATOR = "You";
export const ITEM_CREATOR_HINT = "This device";

/** "3 Dec 2026, 09:15" — local time, minute precision. */
export function formatInfoWhen(timestamp: number): string {
  return format(timestamp, "d MMM yyyy, HH:mm");
}

/**
 * When the server last confirmed this record, or the honest fallback.
 * Only a stored confirmation counts — a local save never updates it.
 */
export function describeLastSynced(lastSyncedAt: number | null): string {
  if (typeof lastSyncedAt === "number" && lastSyncedAt > 0) {
    return formatInfoWhen(lastSyncedAt);
  }

  return NEVER_SYNCED_LABEL;
}
