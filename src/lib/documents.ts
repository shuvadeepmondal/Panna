/**
 * Document management storage.
 *
 * Documents and folders live in a single IndexedDB database (Dexie), so the
 * library, the folders that organise it and the trash that holds it are all
 * one store rather than a set of parallel copies. Only fields that are
 * always valid index keys are indexed — a document with no folder and a
 * document that is not deleted simply keep `null`.
 *
 * Everything is local-first: nothing here ever leaves the device.
 */

import { nanoid } from "nanoid";
import type {
  AutosaveAdapter,
  StoredRecord,
  WriteResult,
} from "./autosave";
import { getDatabase, table } from "./db";

/** The four paper tints folders and documents are painted with. */
export type PaperColor = "peach" | "lavender" | "mint" | "butter";

export const PAPER_COLORS: readonly PaperColor[] = [
  "peach",
  "lavender",
  "mint",
  "butter",
] as const;

export interface Folder {
  id: string;
  name: string;
  color: PaperColor;
  createdAt: number;
  updatedAt: number;
}

export interface LibraryDocument {
  id: string;
  /** Plain text heading — empty means "Untitled" on screen. */
  title: string;
  /** Serialized editor HTML. */
  content: string;
  /** `null` when the document sits at the top level. */
  folderId: string | null;
  favorite: boolean;
  pinned: boolean;
  /** Set once when the document is created and never touched again. */
  createdAt: number;
  /** Moves forward on every content change; never backwards. */
  updatedAt: number;
  /**
   * When the server last confirmed a sync of this exact record. Stays
   * `null` until that confirmation actually happens — a local write is
   * not a sync, so nothing here may set it.
   */
  lastSyncedAt: number | null;
  /** `null` while the document is live, a timestamp once it is trashed. */
  deletedAt: number | null;
  /**
   * Local write counter behind the editor's conflict-safe autosave: a
   * save only lands while storage still holds the version it was based
   * on. Absent on records older builds wrote, which read as version 0.
   * Never sent anywhere — sync only ever looks at the dates.
   */
  version?: number;
}

export interface LibraryData {
  folders: Folder[];
  documents: LibraryDocument[];
}

const foldersTable = () => table<Folder, string>("folders");
const documentsTable = () =>
  table<LibraryDocument, string>("documents");

/** Oldest folder first, so the list never reshuffles itself. */
export function sortFolders(folders: Folder[]): Folder[] {
  return [...folders].sort((a, b) => a.createdAt - b.createdAt);
}

/** Pinned documents lead, everything else is most recently edited first. */
export function sortDocuments(documents: LibraryDocument[]): LibraryDocument[] {
  return [...documents].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
}

export async function fetchLibrary(): Promise<LibraryData> {
  const [folders, documents] = await Promise.all([
    foldersTable().toArray(),
    documentsTable().toArray(),
  ]);

  return {
    folders: sortFolders(folders),
    documents: sortDocuments(documents),
  };
}

export async function createFolder(name: string): Promise<Folder> {
  const now = Date.now();
  const folder: Folder = {
    id: nanoid(10),
    name: name.trim(),
    color: PAPER_COLORS[(await foldersTable().count()) % PAPER_COLORS.length],
    createdAt: now,
    updatedAt: now,
  };

  await foldersTable().add(folder);
  return folder;
}

export async function renameFolder(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (trimmed === "") return;

  await foldersTable().update(id, { name: trimmed, updatedAt: Date.now() });
}

/** Dropping a folder never drops its documents — they move up a level. */
export async function deleteFolder(id: string): Promise<void> {
  const db = getDatabase();

  await db.transaction("rw", foldersTable(), documentsTable(), async () => {
    await documentsTable()
      .toCollection()
      .modify((document) => {
        if (document.folderId === id) document.folderId = null;
      });
    await foldersTable().delete(id);
  });
}

export async function getDocument(id: string): Promise<LibraryDocument | null> {
  const record = await documentsTable().get(id);
  return record ?? null;
}

export async function createDocument(
  input: {
    folderId?: string | null;
    /** Used when adopting writing that predates the library. */
    title?: string;
    content?: string;
    createdAt?: number;
    updatedAt?: number;
  } = {},
): Promise<LibraryDocument> {
  const now = Date.now();
  const document: LibraryDocument = {
    id: nanoid(10),
    title: input.title ?? "",
    content: input.content ?? "",
    folderId: input.folderId ?? null,
    favorite: false,
    pinned: false,
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? now,
    lastSyncedAt: null,
    deletedAt: null,
    version: 1,
  };

  await documentsTable().add(document);
  return document;
}

export async function renameDocument(
  id: string,
  title: string,
): Promise<void> {
  await documentsTable().update(id, { title, updatedAt: Date.now() });
}

export async function moveDocument(
  id: string,
  folderId: string | null,
): Promise<void> {
  await documentsTable().update(id, { folderId });
}

export async function setFavorite(id: string, value: boolean): Promise<void> {
  await documentsTable().update(id, { favorite: value });
}

export async function setPinned(id: string, value: boolean): Promise<void> {
  await documentsTable().update(id, { pinned: value });
}

/**
 * Copies a document into a brand-new record with its own id and its own
 * content, so editing either one leaves the other alone. The copy starts
 * unpinned and unfavorited — those flags belong to the original.
 */
export async function duplicateDocument(
  id: string,
): Promise<LibraryDocument | null> {
  const source = await documentsTable().get(id);
  if (!source) return null;

  const now = Date.now();
  const copy: LibraryDocument = {
    ...source,
    id: nanoid(10),
    title: duplicateTitle(source.title),
    favorite: false,
    pinned: false,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    // The copy is a brand-new record the server has never seen.
    lastSyncedAt: null,
  };

  await documentsTable().add(copy);
  return copy;
}

function duplicateTitle(title: string): string {
  const base = title.trim() === "" ? "Untitled" : title.trim();
  return `${base} (copy)`;
}

export async function trashDocument(id: string): Promise<void> {
  await documentsTable().update(id, { deletedAt: Date.now() });
}

/**
 * Restoring touches one field: the trash timestamp. Content, folder,
 * favorite, pin, and both dates come back exactly as they were.
 */
export async function restoreDocument(id: string): Promise<void> {
  await documentsTable().update(id, { deletedAt: null });
}

export async function purgeDocument(id: string): Promise<void> {
  await documentsTable().delete(id);
}

/**
 * Records a server-confirmed sync of one document. Only a real transport
 * confirmation may call this — a local write never touches the field, so
 * the date on screen can always be trusted.
 */
export async function confirmDocumentSynced(
  id: string,
  confirmedAt: number,
): Promise<void> {
  await documentsTable().update(id, { lastSyncedAt: confirmedAt });
}

/** What the writing canvas puts into a document: its two fields. */
export interface DocumentContent {
  title: string;
  content: string;
  updatedAt: number;
}

function toStoredContent(record: LibraryDocument): StoredRecord<DocumentContent> {
  return {
    payload: {
      title: record.title,
      content: record.content,
      updatedAt: record.updatedAt,
    },
    version: record.version ?? 0,
    updatedAt: record.updatedAt,
  };
}

/**
 * The storage half of the editor's autosave, keyed by the open document.
 *
 * Every keystroke lands on the document the canvas was opened for — never
 * on a shared scratch record — so documents keep their own titles, their
 * own content and their own dates, and one document can never overwrite
 * another. Only the two content fields and the edit date move: folder,
 * favorite, pin, trash and sync bookkeeping belong to storage and are
 * carried through untouched. `onSaved` fires after the write commits so
 * the library views can follow along without re-reading the whole store.
 */
export function documentContentAdapter(
  id: string,
  onSaved?: (document: LibraryDocument) => void,
): AutosaveAdapter<DocumentContent> {
  return {
    async read() {
      const record = await documentsTable().get(id);
      return record ? toStoredContent(record) : null;
    },

    async write(
      payload,
      baseVersion,
      editedAt,
    ): Promise<WriteResult<DocumentContent>> {
      const outcome = await getDatabase().transaction(
        "rw",
        documentsTable(),
        async (): Promise<{
          result: WriteResult<DocumentContent>;
          saved: LibraryDocument | null;
        }> => {
          const current = await documentsTable().get(id);

          // Purged underneath us: report a failure rather than letting the
          // engine write a fresh record back from nothing.
          if (!current) return { result: { kind: "error" }, saved: null };

          const version = current.version ?? 0;
          if (version !== baseVersion) {
            return {
              result: { kind: "stale", stored: toStoredContent(current) },
              saved: null,
            };
          }

          const next: LibraryDocument = {
            ...current,
            title: payload.title,
            content: payload.content,
            // Dates only ever move forward.
            updatedAt: Math.max(editedAt, current.updatedAt),
            version: version + 1,
          };
          await documentsTable().put(next);

          return {
            result: { kind: "saved", stored: toStoredContent(next) },
            saved: next,
          };
        },
      );

      if (outcome.saved) onSaved?.(outcome.saved);
      return outcome.result;
    },
  };
}
