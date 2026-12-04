/**
 * Local-only persistence for Quick Notes.
 *
 * Notes live in the same IndexedDB database as the library and the editor
 * draft — one store, one place to look — and each note is written on its
 * own, so a keystroke in one note never rewrites the notebook. Writes go
 * through the shared autosave engine, which keeps them debounced and
 * conflict-safe.
 *
 * Notes created by older builds sat in `localStorage`; they are moved into
 * the database the first time the notebook is opened. Nothing here ever
 * leaves the device.
 */

import { nanoid } from "nanoid";
import type { AutosaveAdapter, StoredRecord, WriteResult } from "./autosave";
import { getDatabase, table } from "./db";

/** The four paper tints a note can be written on. */
export type QuickNoteColor = "peach" | "lavender" | "mint" | "butter";

export const NOTE_COLORS: readonly QuickNoteColor[] = [
  "peach",
  "lavender",
  "mint",
  "butter",
] as const;

export interface QuickNote {
  /** Short, url-safe identity. */
  id: string;
  /** Plain text heading. */
  title: string;
  /** Plain text body — no rich text, on purpose. */
  body: string;
  /** Paper tint used by the card. */
  color: QuickNoteColor;
  /** Set once when the note is created and never touched again. */
  createdAt: number;
  /** Moves forward on every content change; never backwards. */
  updatedAt: number;
  /**
   * When the server last confirmed a sync of this note. Stays `null`
   * until that confirmation actually happens — saving to this device is
   * not a sync, so no content write may ever set it.
   */
  lastSyncedAt: number | null;
}

/** How a note is stored: the note itself plus its write counter. */
interface QuickNoteRecord extends QuickNote {
  version: number;
}

const LEGACY_STORAGE_KEY = "panna:quick-notes:v1";

const notesTable = () => table<QuickNoteRecord, string>("notes");

function isNoteColor(value: unknown): value is QuickNoteColor {
  return (
    typeof value === "string" &&
    (NOTE_COLORS as readonly string[]).includes(value)
  );
}

/** Coerces one stored entry, dropping anything unusable. */
function normalize(value: unknown): QuickNote | null {
  if (!value || typeof value !== "object") return null;

  const candidate = value as Partial<QuickNote>;
  if (typeof candidate.id !== "string" || candidate.id.length === 0) return null;
  if (typeof candidate.title !== "string") return null;
  if (typeof candidate.body !== "string") return null;

  const createdAt =
    typeof candidate.createdAt === "number" ? candidate.createdAt : 0;

  return {
    id: candidate.id,
    title: candidate.title,
    body: candidate.body,
    color: isNoteColor(candidate.color) ? candidate.color : "peach",
    createdAt,
    updatedAt:
      typeof candidate.updatedAt === "number" ? candidate.updatedAt : createdAt,
    lastSyncedAt:
      typeof candidate.lastSyncedAt === "number"
        ? candidate.lastSyncedAt
        : null,
  };
}

function toStored(record: QuickNoteRecord): StoredRecord<QuickNote> {
  return {
    payload: toPayload(record),
    version: record.version,
    updatedAt: record.updatedAt,
  };
}

function toPayload(record: QuickNoteRecord): QuickNote {
  return {
    id: record.id,
    title: record.title,
    body: record.body,
    color: record.color,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    lastSyncedAt:
      typeof record.lastSyncedAt === "number" ? record.lastSyncedAt : null,
  };
}

/** Reads the notebook, including anything an older build left behind. */
export async function loadQuickNotes(): Promise<QuickNote[]> {
  const stored = await notesTable().toArray();

  if (stored.length > 0) {
    return sortQuickNotes(stored.map(toPayload));
  }

  const legacy = readLegacyNotes();
  if (legacy.length === 0) return [];

  await notesTable().bulkPut(
    legacy.map((note) => ({ ...note, version: 1 })),
  );
  clearLegacyNotes();

  return sortQuickNotes(legacy);
}

/** Drops one note from the notebook. */
export async function deleteQuickNote(id: string): Promise<void> {
  await notesTable().delete(id);
}

/**
 * Records a server-confirmed sync of one note. Only a real transport
 * confirmation may call this — content writes deliberately leave
 * `lastSyncedAt` alone, so this is the single place it ever moves.
 */
export async function confirmQuickNoteSynced(
  id: string,
  confirmedAt: number,
): Promise<void> {
  await notesTable().update(id, { lastSyncedAt: confirmedAt });
}

/**
 * The storage half of one note's autosave. Reads and writes are keyed by
 * the note's own id, and a write only lands when storage still holds the
 * version it was based on.
 */
export function quickNoteAdapter(id: string): AutosaveAdapter<QuickNote> {
  return {
    async read() {
      const record = await notesTable().get(id);
      return record ? toStored(record) : null;
    },

    async write(
      payload,
      baseVersion,
      editedAt,
    ): Promise<WriteResult<QuickNote>> {
      return getDatabase().transaction(
        "rw",
        notesTable(),
        async (): Promise<WriteResult<QuickNote>> => {
          const current = await notesTable().get(id);
          const version = current?.version ?? 0;

          if (version !== baseVersion) {
            return {
              kind: "stale",
              stored: current ? toStored(current) : null,
            };
          }

          const next: QuickNoteRecord = {
            ...payload,
            id,
            version: version + 1,
            updatedAt: editedAt,
            // Sync bookkeeping belongs to storage, not to a content write:
            // this keeps an edit from clearing or inventing a sync date.
            lastSyncedAt:
              typeof current?.lastSyncedAt === "number"
                ? current.lastSyncedAt
                : null,
          };
          await notesTable().put(next);

          return { kind: "saved", stored: toStored(next) };
        },
      );
    },
  };
}

/** A blank note, tinted by turn, ready for its first words. */
export function createQuickNote(existing: QuickNote[]): QuickNote {
  const now = Date.now();
  const color = NOTE_COLORS[existing.length % NOTE_COLORS.length];

  return {
    id: nanoid(10),
    title: "",
    body: "",
    color,
    createdAt: now,
    updatedAt: now,
    lastSyncedAt: null,
  };
}

/** Most recently edited first. */
export function sortQuickNotes(notes: QuickNote[]): QuickNote[] {
  return [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
}

/** A note nobody has written a single word on yet. */
export function isBlankQuickNote(note: QuickNote): boolean {
  return note.title.trim() === "" && note.body.trim() === "";
}

/** Reads the list older builds kept in `localStorage`. */
function readLegacyNotes(): QuickNote[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map(normalize)
      .filter((note): note is QuickNote => note !== null);
  } catch {
    return [];
  }
}

function clearLegacyNotes(): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    /* A leftover key is harmless: it is ignored once the database has notes. */
  }
}

/**
 * A fresh note has been asked for from somewhere else in the app (the
 * sidebar's "New note" action). The flag is armed here and spent by the
 * Quick Notes screen, so navigation and creation stay decoupled.
 */
let createArmed = false;

export function armQuickNoteCreate(): void {
  createArmed = true;
}

/** Returns and clears the armed request. */
export function takeQuickNoteCreate(): boolean {
  const armed = createArmed;
  createArmed = false;
  return armed;
}
