/**
 * Moving Panna's content in and out of the device as JSON.
 *
 * Export is a plain snapshot of the three content tables — folders,
 * documents (trash included) and Quick Notes — offered as a download.
 * Import validates the file, then merges it into local storage with the
 * newest `updatedAt` winning per record, so re-importing an older
 * backup can never roll content back.
 *
 * One honesty rule is absolute: imported `lastSyncedAt` values are
 * discarded and reset to `null`. Only a transport confirmation on *this*
 * device may mark a record synced, so a file can never claim a sync
 * that never happened here.
 */

import type { Folder, LibraryDocument } from "./documents";
import type { QuickNote } from "./quick-notes";

export const EXPORT_FORMAT = "panna-export";
export const EXPORT_VERSION = 1;

export interface ExportPayload {
  format: typeof EXPORT_FORMAT;
  version: number;
  exportedAt: number;
  folders: Folder[];
  documents: LibraryDocument[];
  notes: QuickNote[];
}

/** The snapshot handed to the download. */
export function buildExportPayload(input: {
  folders: Folder[];
  documents: LibraryDocument[];
  notes: QuickNote[];
  exportedAt?: number;
}): ExportPayload {
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: input.exportedAt ?? Date.now(),
    folders: input.folders,
    documents: input.documents,
    notes: input.notes,
  };
}

/** `panna-export-2026-12-03.json` — stable, sortable, no spaces. */
export function exportFileName(at: Date = new Date()): string {
  const day = at.toISOString().slice(0, 10);
  return `panna-export-${day}.json`;
}

export interface ImportCounts {
  folders: number;
  documents: number;
  notes: number;
  /** Records the file carried that this device already has newer of. */
  skipped: number;
  /** Entries that failed validation and were left out. */
  invalid: number;
}

export interface ImportResult {
  ok: boolean;
  /** Friendly reason, when `ok` is false. */
  error: string | null;
  folders: Folder[];
  documents: LibraryDocument[];
  notes: QuickNote[];
  counts: ImportCounts;
}

const emptyCounts = (): ImportCounts => ({
  folders: 0,
  documents: 0,
  notes: 0,
  skipped: 0,
  invalid: 0,
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function isTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isOptionalTimestamp(value: unknown): boolean {
  return value === null || isTimestamp(value);
}

function isPaperColor(value: unknown): boolean {
  return (
    value === "peach" ||
    value === "lavender" ||
    value === "mint" ||
    value === "butter"
  );
}

function isFolder(value: unknown): value is Folder {
  if (!isRecord(value)) return false;
  return (
    isId(value.id) &&
    typeof value.name === "string" &&
    isPaperColor(value.color) &&
    isTimestamp(value.createdAt) &&
    isTimestamp(value.updatedAt)
  );
}

function isDocument(value: unknown): value is LibraryDocument {
  if (!isRecord(value)) return false;
  return (
    isId(value.id) &&
    typeof value.title === "string" &&
    typeof value.content === "string" &&
    (value.folderId === null || isId(value.folderId)) &&
    typeof value.favorite === "boolean" &&
    typeof value.pinned === "boolean" &&
    isTimestamp(value.createdAt) &&
    isTimestamp(value.updatedAt) &&
    isOptionalTimestamp(value.lastSyncedAt) &&
    isOptionalTimestamp(value.deletedAt)
  );
}

function isNote(value: unknown): value is QuickNote {
  if (!isRecord(value)) return false;
  return (
    isId(value.id) &&
    typeof value.title === "string" &&
    typeof value.body === "string" &&
    isPaperColor(value.color) &&
    isTimestamp(value.createdAt) &&
    isTimestamp(value.updatedAt) &&
    isOptionalTimestamp(value.lastSyncedAt)
  );
}

function readArray(
  source: Record<string, unknown>,
  key: string,
  isItem: (value: unknown) => boolean,
): { valid: unknown[]; invalid: number } {
  const raw = source[key];
  if (!Array.isArray(raw)) return { valid: [], invalid: 0 };
  const valid: unknown[] = [];
  let invalid = 0;
  for (const item of raw) {
    if (isItem(item)) valid.push(item);
    else invalid += 1;
  }
  return { valid, invalid };
}

/**
 * Parses and validates a Panna export. Never throws: a bad file comes
 * back as an honest error the UI can show.
 */
export function parseImport(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return {
      ok: false,
      error: "That file isn’t a Panna export.",
      folders: [],
      documents: [],
      notes: [],
      counts: emptyCounts(),
    };
  }

  if (!isRecord(parsed) || parsed.format !== EXPORT_FORMAT) {
    return {
      ok: false,
      error: "That file isn’t a Panna export.",
      folders: [],
      documents: [],
      notes: [],
      counts: emptyCounts(),
    };
  }

  const folders = readArray(parsed, "folders", isFolder);
  const documents = readArray(parsed, "documents", isDocument);
  const notes = readArray(parsed, "notes", isNote);

  const counts = emptyCounts();
  counts.folders = folders.valid.length;
  counts.documents = documents.valid.length;
  counts.notes = notes.valid.length;
  counts.invalid = folders.invalid + documents.invalid + notes.invalid;

  if (
    counts.folders === 0 &&
    counts.documents === 0 &&
    counts.notes === 0 &&
    counts.invalid === 0
  ) {
    return {
      ok: false,
      error: "That export has no documents, folders or notes in it.",
      folders: [],
      documents: [],
      notes: [],
      counts,
    };
  }

  return {
    ok: true,
    error: null,
    folders: folders.valid as Folder[],
    documents: documents.valid as LibraryDocument[],
    notes: notes.valid as QuickNote[],
    counts,
  };
}

/**
 * Merges imported records into what the device already holds: the newer
 * `updatedAt` wins per id, ties keep the local record, and every
 * imported `lastSyncedAt` is cleared — this device has never had those
 * records confirmed by a server.
 */
export function mergeImportedRecords<
  T extends { id: string; updatedAt: number; lastSyncedAt?: number | null },
>(local: T[], incoming: T[]): { keep: T[]; added: number; skipped: number } {
  const byId = new Map<string, T>();
  for (const record of local) byId.set(record.id, record);

  let added = 0;
  let skipped = 0;

  for (const record of incoming) {
    const existing = byId.get(record.id);
    // Folders carry no sync bookkeeping; documents and notes do, and
    // an imported confirmation never counts on this device.
    const cleared = (
      "lastSyncedAt" in record ? { ...record, lastSyncedAt: null } : record
    ) as T;
    if (!existing) {
      byId.set(record.id, cleared);
      added += 1;
      continue;
    }
    if (record.updatedAt > existing.updatedAt) {
      byId.set(record.id, cleared);
      added += 1;
    } else {
      skipped += 1;
    }
  }

  return { keep: [...byId.values()], added, skipped };
}

/** Human byte sizes for the storage meter: "4.2 MB of 1.0 GB". */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = value >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${units[unit]}`;
}

/** `navigator.storage.estimate()`, with a null when unavailable. */
export async function readStorageEstimate(): Promise<{
  usage: number;
  quota: number;
} | null> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.estimate) {
      return null;
    }
    const result = await navigator.storage.estimate();
    if (typeof result.usage !== "number" || typeof result.quota !== "number") {
      return null;
    }
    return { usage: result.usage, quota: result.quota };
  } catch {
    return null;
  }
}
