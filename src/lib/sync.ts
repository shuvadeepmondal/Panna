/**
 * Synchronization status — honest by construction.
 *
 * Panna has no cloud backend yet, so this module never pretends otherwise.
 * Every state on screen is derived from signals that actually exist:
 *
 * - "Offline" comes from the browser's own connectivity events.
 * - "Syncing" is a real attempt in flight through the transport seam.
 * - "Failed" is the real outcome of an attempt that could not complete.
 * - "Synced" appears only when the server has confirmed the record's
 *   current content (`lastSyncedAt >= updatedAt`) — nothing else may set
 *   `lastSyncedAt`, so a local save can never read as a sync.
 * - "Pending" is everything else: local changes no server has confirmed.
 *
 * The transport is a pluggable seam (like `AutosaveAdapter`), not an
 * invented API. Today it is unconfigured, so an attempt honestly fails
 * with "Couldn't reach a sync service" and offers a Retry. When a real
 * backend lands, it plugs in here and the same states light up — with
 * "Synced" reserved for genuine server confirmation.
 */

import { create } from "zustand";
import {
  confirmDocumentSynced,
  fetchLibrary,
  type LibraryDocument,
} from "./documents";
import { confirmQuickNoteSynced, loadQuickNotes } from "./quick-notes";
import { useSettingsStore } from "./settings-store";

/** The five states the sync UI shows, and nothing else. */
export type SyncState = "synced" | "pending" | "syncing" | "failed" | "offline";

/** The bookkeeping every syncable record carries. */
export interface SyncableRecord {
  id: string;
  updatedAt: number;
  lastSyncedAt: number | null;
}

/** Runtime facts that override a record's own sync bookkeeping. */
export interface SyncContext {
  online: boolean;
  inFlight: readonly string[];
  /** Record id → friendly reason the last attempt failed. */
  failures: Readonly<Record<string, string>>;
}

/**
 * The server has confirmed this exact content: a confirmation exists and
 * no local edit has landed since. Nothing weaker counts.
 */
export function isServerConfirmed(record: SyncableRecord): boolean {
  return (
    typeof record.lastSyncedAt === "number" &&
    record.lastSyncedAt >= record.updatedAt
  );
}

/** One record's state, most urgent signal first. */
export function deriveSyncState(
  record: SyncableRecord,
  context: SyncContext,
): SyncState {
  if (!context.online) return "offline";
  if (context.inFlight.includes(record.id)) return "syncing";
  if (Object.prototype.hasOwnProperty.call(context.failures, record.id)) {
    return "failed";
  }
  return isServerConfirmed(record) ? "synced" : "pending";
}

/** What the whole library looks like at a glance. */
export interface SyncCounts {
  synced: number;
  total: number;
}

/** Everything the global status bar aggregates over. */
export interface SyncSnapshot extends SyncContext {
  running: boolean;
  counts: SyncCounts | null;
}

/** The single global state, most urgent signal first. */
export function aggregateSyncState(snapshot: SyncSnapshot): SyncState {
  if (!snapshot.online) return "offline";
  if (snapshot.running || snapshot.inFlight.length > 0) return "syncing";
  if (Object.keys(snapshot.failures).length > 0) return "failed";
  if (
    snapshot.counts !== null &&
    snapshot.counts.total > 0 &&
    snapshot.counts.synced === snapshot.counts.total
  ) {
    return "synced";
  }
  return "pending";
}

/** Friendly, honest reasons an attempt can fail. */
export const SYNC_REASON_UNAVAILABLE = "Couldn’t reach a sync service";
export const SYNC_REASON_OFFLINE = "You’re offline";
export const SYNC_REASON_UNKNOWN = "Couldn’t sync right now";

/** One record as the transport would hand it over. */
export interface SyncDelivery extends SyncableRecord {
  kind: "document" | "note";
}

/**
 * The seam a real backend plugs into. Resolves only once the service has
 * confirmed the records; rejects when it could not. The confirmation
 * timestamps that arrive with a successful delivery are the only thing
 * that may be persisted into `lastSyncedAt`.
 */
export interface SyncTransport {
  deliver(records: SyncDelivery[]): Promise<void>;
}

let transport: SyncTransport | null = null;

/** Wires the real sync service in once one exists. */
export function setSyncTransport(next: SyncTransport | null): void {
  transport = next;
}

/**
 * A system notification for a failed run — only when the user opted in
 * and the browser has already granted permission. Never requests
 * permission here; that happens in Settings where the choice is made.
 */
function notifySyncFailure(reason: string): void {
  try {
    if (typeof Notification === "undefined") return;
    if (Notification.permission !== "granted") return;
    const { syncFailures } = useSettingsStore.getState().notifications;
    if (!syncFailures) return;
    new Notification("Panna couldn’t sync", {
      body: reason,
      icon: "/panna.png",
      tag: "panna-sync-failure",
    });
  } catch {
    /* A refused notification must never break the sync path. */
  }
}

async function collectRecords(): Promise<SyncDelivery[]> {
  const [library, notes] = await Promise.all([
    fetchLibrary(),
    loadQuickNotes(),
  ]);

  const documents: SyncDelivery[] = library.documents
    .filter((document: LibraryDocument) => document.deletedAt === null)
    .map((document) => ({
      id: document.id,
      kind: "document",
      updatedAt: document.updatedAt,
      lastSyncedAt: document.lastSyncedAt,
    }));

  const quickNotes: SyncDelivery[] = notes.map((note) => ({
    id: note.id,
    kind: "note",
    updatedAt: note.updatedAt,
    lastSyncedAt: note.lastSyncedAt,
  }));

  return [...documents, ...quickNotes];
}

function withoutKeys(
  record: Readonly<Record<string, string>>,
  keys: readonly string[],
): Record<string, string> {
  const next = { ...record };
  for (const key of keys) delete next[key];
  return next;
}

interface SyncStoreState extends SyncSnapshot {
  /** Last time a server confirmed anything on this device. */
  lastConfirmedAt: number | null;
  /** Friendly reason the most recent run failed, for the status bar. */
  lastRunError: string | null;
  syncAll: () => Promise<void>;
  syncOne: (id: string) => Promise<void>;
  retryFailed: () => Promise<void>;
  refresh: () => Promise<void>;
}

/**
 * One store for the whole app: the status bar, the list rows, the note
 * cards and the Info panel all read the same honest state, so the five
 * surfaces can never disagree with each other.
 */
export const useSyncStore = create<SyncStoreState>((set, get) => {
  /** Attempts the given records; the only place failures are recorded. */
  const run = async (
    records: SyncDelivery[],
    global: boolean,
  ): Promise<void> => {
    if (records.length === 0) return;
    // Offline never becomes a failure — the Offline state says it better.
    if (!get().online) return;

    const ids = records.map((record) => record.id);
    set((state) => ({
      inFlight: [
        ...state.inFlight,
        ...ids.filter((id) => !state.inFlight.includes(id)),
      ],
      running: global ? true : state.running,
      lastRunError: global ? null : state.lastRunError,
      failures: withoutKeys(state.failures, ids),
    }));

    let earlyReason: string | null = null;
    try {
      if (!transport) {
        earlyReason = SYNC_REASON_UNAVAILABLE;
        throw new Error("sync transport unavailable");
      }
      if (!get().online) {
        earlyReason = SYNC_REASON_OFFLINE;
        throw new Error("went offline");
      }

      await transport.deliver(records);

      // The service confirmed this content: record when the confirmation
      // arrived. This is the only write to `lastSyncedAt` in Panna.
      const confirmedAt = Date.now();
      await Promise.all(
        records.map((record) =>
          record.kind === "document"
            ? confirmDocumentSynced(record.id, confirmedAt)
            : confirmQuickNoteSynced(record.id, confirmedAt),
        ),
      );
    } catch {
      const reason =
        earlyReason ?? (get().online ? SYNC_REASON_UNKNOWN : SYNC_REASON_OFFLINE);
      set((state) => ({
        failures: {
          ...state.failures,
          ...Object.fromEntries(ids.map((id) => [id, reason])),
        },
        lastRunError: reason,
      }));
      if (global) notifySyncFailure(reason);
    } finally {
      set((state) => ({
        inFlight: state.inFlight.filter((id) => !ids.includes(id)),
        running: global ? false : state.running,
      }));
      await get().refresh();
    }
  };

  return {
    // Starts as the server value so hydration matches; the status bar
    // corrects it from the real connectivity events after mounting.
    online: true,
    running: false,
    inFlight: [],
    failures: {},
    counts: null,
    lastConfirmedAt: null,
    lastRunError: null,

    refresh: async () => {
      try {
        const records = await collectRecords();
        let synced = 0;
        let lastConfirmedAt: number | null = null;
        for (const record of records) {
          if (isServerConfirmed(record)) synced += 1;
          if (
            typeof record.lastSyncedAt === "number" &&
            (lastConfirmedAt === null || record.lastSyncedAt > lastConfirmedAt)
          ) {
            lastConfirmedAt = record.lastSyncedAt;
          }
        }
        set({
          counts: { synced, total: records.length },
          lastConfirmedAt,
        });
      } catch {
        /* Storage is unreachable — keep the last snapshot that was true. */
      }
    },

    syncAll: async () => {
      // One global run at a time: a second click must not race the first
      // run's cleanup and blank out state that is still in flight.
      if (get().running) return;

      let records: SyncDelivery[];
      try {
        records = await collectRecords();
      } catch {
        set({ lastRunError: SYNC_REASON_UNKNOWN });
        return;
      }
      await run(records, true);
    },

    syncOne: async (id) => {
      if (get().inFlight.includes(id)) return;

      let records: SyncDelivery[];
      try {
        records = await collectRecords();
      } catch {
        set({ lastRunError: SYNC_REASON_UNKNOWN });
        return;
      }
      await run(
        records.filter((record) => record.id === id),
        false,
      );
    },

    retryFailed: async () => {
      if (get().running) return;
      const failedIds = Object.keys(get().failures);
      if (failedIds.length === 0) return;

      let records: SyncDelivery[];
      try {
        records = await collectRecords();
      } catch {
        set({ lastRunError: SYNC_REASON_UNKNOWN });
        return;
      }
      await run(
        records.filter((record) => failedIds.includes(record.id)),
        true,
      );
    },
  };
});
