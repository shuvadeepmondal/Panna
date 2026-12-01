/**
 * Local-only persistence for Quick Notes.
 *
 * Quick Notes share the same storage layer as the document draft — one
 * browser-owned `localStorage`, one versioned key per feature — so there is
 * never a second database to keep in sync. Nothing here ever leaves the
 * device, and reading is kept deliberately cheap: Quick Notes must feel
 * lighter and faster than the full document editor.
 */

import { nanoid } from "nanoid";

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
  createdAt: number;
  updatedAt: number;
}

const STORAGE_KEY = "panna:quick-notes:v1";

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
  };
}

/**
 * Reads every stored note.
 *
 * Resolves with an empty list when nothing has been written yet, and rejects
 * when storage is blocked or holds something unreadable — the screen shows
 * its error state instead of pretending the notebook is empty.
 */
export async function loadQuickNotes(): Promise<QuickNote[]> {
  if (typeof window === "undefined") return [];

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Quick notes could not be read.");
  }

  if (!Array.isArray(parsed)) {
    throw new Error("Quick notes could not be read.");
  }

  return parsed
    .map(normalize)
    .filter((note): note is QuickNote => note !== null);
}

/** Writes the whole list. Returns `false` when storage is unavailable or full. */
export function writeQuickNotes(notes: QuickNote[]): boolean {
  if (typeof window === "undefined") return false;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    return true;
  } catch {
    return false;
  }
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
  };
}

/** Most recently edited first. */
export function sortQuickNotes(notes: QuickNote[]): QuickNote[] {
  return [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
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
