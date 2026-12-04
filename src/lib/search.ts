/**
 * Searching Panna's own storage.
 *
 * Documents, folders and Quick Notes are read out of the local database in
 * one transaction, so search works with the network switched off, sees a
 * single consistent snapshot, and never sends a keystroke anywhere. Document
 * HTML is flattened to plain text once and then cached, which keeps typing
 * smooth no matter how large the library grows.
 */

import { getDatabase, table } from "./db";
import type { Folder, LibraryDocument } from "./documents";
import type { QuickNote } from "./quick-notes";

export type SearchKind = "document" | "note" | "folder";

export interface SearchHit {
  kind: SearchKind;
  id: string;
  /** Raw heading — an empty one reads "Untitled" on screen. */
  title: string;
  /** Plain text the snippet is carved out of. Empty for folders. */
  text: string;
  /** Where the hit lives: a folder name, "Quick Notes" or "Library". */
  location: string;
  /** Folder of a document, so the library can reveal it alongside. */
  folderId: string | null;
  updatedAt: number;
}

/** One run of matched and unmatched stretches, ready to render. */
export interface TextSegment {
  text: string;
  match: boolean;
}

const MAX_HITS = 30;
const MAX_TERMS = 12;
const MAX_RECENTS = 6;
const RECENTS_ID = "recent";
const CACHE_LIMIT = 400;

interface CachedText {
  updatedAt: number;
  text: string;
}

const textCache = new Map<string, CachedText>();

/** Splits a query into the lowercase words every one of them has to match. */
export function parseTerms(query: string): string[] {
  const trimmed = query.trim().toLowerCase();
  if (trimmed === "") return [];
  return trimmed.split(/\s+/).slice(0, MAX_TERMS);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildPattern(terms: string[]): RegExp | null {
  const parts = terms
    .filter((term) => term.length > 0)
    .map(escapeRegExp)
    // Longest first, so "panna" wins over "pan" inside the same word.
    .sort((a, b) => b.length - a.length);

  if (parts.length === 0) return null;
  return new RegExp(parts.join("|"), "gi");
}

/** Splits `value` into runs of text, marking the ones that matched. */
export function highlight(value: string, terms: string[]): TextSegment[] {
  if (value === "") return [];
  const pattern = buildPattern(terms);
  if (!pattern) return [{ text: value, match: false }];

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const match of value.matchAll(pattern)) {
    const at = match.index ?? 0;
    if (at > cursor) segments.push({ text: value.slice(cursor, at), match: false });
    segments.push({ text: match[0], match: true });
    cursor = at + match[0].length;
  }

  if (cursor < value.length) {
    segments.push({ text: value.slice(cursor), match: false });
  }

  return segments;
}

/** Flattens editor HTML into the plain text search matches against. */
function plainText(html: string): string {
  if (html === "") return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function normalize(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** Cached so a keystroke never re-parses a document it already knows. */
function documentText(document: LibraryDocument): string {
  const cached = textCache.get(document.id);
  if (cached && cached.updatedAt === document.updatedAt) return cached.text;

  const text = plainText(document.content);
  if (textCache.size >= CACHE_LIMIT) textCache.clear();
  textCache.set(document.id, { updatedAt: document.updatedAt, text });
  return text;
}

/**
 * Ranks one candidate. Every term has to land somewhere — in the heading or
 * in the body — otherwise the candidate is not a hit at all.
 */
function score(title: string, text: string, terms: string[]): number | null {
  const heading = title.toLowerCase();
  const body = text.toLowerCase();
  let total = 0;
  let inHeading = 0;

  for (const term of terms) {
    const at = heading.indexOf(term);
    if (at !== -1) {
      inHeading += 1;
      total += at === 0 ? 100 : 60;
      if (heading === term) total += 60;
      continue;
    }
    if (body.indexOf(term) !== -1) {
      total += 20;
      continue;
    }
    return null;
  }

  if (inHeading === terms.length) total += 40;
  return total;
}

/**
 * A short window of text centred on the earliest match, cut on word
 * boundaries so a snippet never starts halfway through a word.
 */
export function buildSnippet(text: string, terms: string[]): string {
  if (text === "" || terms.length === 0) return "";

  const lower = text.toLowerCase();
  let index = -1;
  for (const term of terms) {
    const at = lower.indexOf(term);
    if (at !== -1 && (index === -1 || at < index)) index = at;
  }
  if (index === -1) index = 0;

  let start = Math.max(0, index - 48);
  let end = Math.min(text.length, index + 112);

  if (start > 0) {
    const boundary = text.indexOf(" ", start);
    if (boundary !== -1 && boundary < index) start = boundary + 1;
  }
  if (end < text.length) {
    const boundary = text.lastIndexOf(" ", end);
    if (boundary !== -1 && boundary > index) end = boundary;
  }

  const slice = text.slice(start, end).trim();
  if (slice === "") return "";
  return `${start > 0 ? "…" : ""}${slice}${end < text.length ? "…" : ""}`;
}

interface Candidate extends SearchHit {
  score: number;
}

/** Reads every searchable record and returns the strongest matches. */
export async function runSearch(query: string): Promise<SearchHit[]> {
  const terms = parseTerms(query);
  if (terms.length === 0) return [];

  const folders = table<Folder, string>("folders");
  const documents = table<LibraryDocument, string>("documents");
  const notes = table<QuickNote, string>("notes");

  const snapshot = await getDatabase().transaction(
    "r",
    folders,
    documents,
    notes,
    async () => ({
      folders: await folders.toArray(),
      documents: await documents.toArray(),
      notes: await notes.toArray(),
    }),
  );

  const folderNames = new Map(
    snapshot.folders.map((folder) => [folder.id, folder.name]),
  );
  const candidates: Candidate[] = [];

  for (const document of snapshot.documents) {
    if (document.deletedAt !== null) continue;
    const text = documentText(document);
    const value = score(document.title, text, terms);
    if (value === null) continue;

    const folderName = document.folderId
      ? (folderNames.get(document.folderId) ?? null)
      : null;

    candidates.push({
      kind: "document",
      id: document.id,
      title: document.title,
      text,
      location: folderName ?? "No folder",
      folderId: document.folderId,
      updatedAt: document.updatedAt,
      score: value,
    });
  }

  for (const note of snapshot.notes) {
    const text = normalize(note.body);
    const value = score(note.title, text, terms);
    if (value === null) continue;

    candidates.push({
      kind: "note",
      id: note.id,
      title: note.title,
      text,
      location: "Quick Notes",
      folderId: null,
      updatedAt: note.updatedAt,
      score: value,
    });
  }

  for (const folder of snapshot.folders) {
    const value = score(folder.name, "", terms);
    if (value === null) continue;

    candidates.push({
      kind: "folder",
      id: folder.id,
      title: folder.name,
      text: "",
      location: "Library",
      folderId: null,
      updatedAt: folder.updatedAt,
      score: value,
    });
  }

  candidates.sort(
    (a, b) => b.score - a.score || b.updatedAt - a.updatedAt,
  );

  return candidates.slice(0, MAX_HITS);
}

interface RecentRecord {
  id: string;
  queries: string[];
  updatedAt: number;
}

const searchesTable = () => table<RecentRecord, string>("searches");

/** Recent queries, newest first. An empty list is never an error. */
export async function loadRecentSearches(): Promise<string[]> {
  try {
    const record = await searchesTable().get(RECENTS_ID);
    return record?.queries ?? [];
  } catch {
    return [];
  }
}

/** Remembers a query once one of its results is actually opened. */
export async function rememberSearch(query: string): Promise<void> {
  const trimmed = query.trim();
  if (trimmed === "") return;

  try {
    const record = await searchesTable().get(RECENTS_ID);
    const previous = record?.queries ?? [];
    const queries = [
      trimmed,
      ...previous.filter(
        (item) => item.toLowerCase() !== trimmed.toLowerCase(),
      ),
    ].slice(0, MAX_RECENTS);

    await searchesTable().put({
      id: RECENTS_ID,
      queries,
      updatedAt: Date.now(),
    });
  } catch {
    /* Recent searches are a nicety and never block the search itself. */
  }
}

export async function clearRecentSearches(): Promise<void> {
  try {
    await searchesTable().delete(RECENTS_ID);
  } catch {
    /* Nothing to clear is not a failure worth showing anyone. */
  }
}
