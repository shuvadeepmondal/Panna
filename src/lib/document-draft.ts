/**
 * Local-only persistence for the document being written.
 *
 * Panna keeps the draft on this device only — cloud sync is intentionally
 * out of scope, so nothing here ever leaves the browser. The draft lives in
 * the same IndexedDB database as the library and the Quick Notes, and is
 * written through the shared autosave engine so keystrokes are debounced,
 * coalesced and never lost to an overlapping write.
 *
 * Drafts made by older builds sat in `localStorage`; they are moved into
 * the database the first time the editor opens.
 */

import type { AutosaveAdapter, StoredRecord, WriteResult } from "./autosave";
import { getDatabase, table } from "./db";

export interface DocumentDraft {
  /** Plain text title. */
  title: string;
  /** Serialized editor HTML. */
  content: string;
  updatedAt: number;
}

/** How a draft is stored: the draft itself plus its write counter. */
interface DocumentDraftRecord extends DocumentDraft {
  id: string;
  version: number;
}

/** The writing canvas keeps exactly one draft, so it keeps one id. */
const DRAFT_ID = "current";
const LEGACY_STORAGE_KEY = "panna:document-draft:v1";

const draftsTable = () => table<DocumentDraftRecord, string>("drafts");

function toPayload(record: DocumentDraftRecord): DocumentDraft {
  return {
    title: record.title,
    content: record.content,
    updatedAt: record.updatedAt,
  };
}

function toStored(record: DocumentDraftRecord): StoredRecord<DocumentDraft> {
  return {
    payload: toPayload(record),
    version: record.version,
    updatedAt: record.updatedAt,
  };
}

/**
 * The storage half of the editor's autosave. Reads and writes both go
 * through the one draft record, and a write only lands when storage still
 * holds the version it was based on.
 */
export function documentDraftAdapter(): AutosaveAdapter<DocumentDraft> {
  return {
    async read() {
      const record = await draftsTable().get(DRAFT_ID);
      if (record) return toStored(record);

      const legacy = readLegacyDraft();
      if (!legacy) return null;

      try {
        const moved: DocumentDraftRecord = {
          ...legacy,
          id: DRAFT_ID,
          version: 1,
        };
        await draftsTable().put(moved);
        clearLegacyDraft();
        return toStored(moved);
      } catch {
        // The move failed, so the record is still absent: hand the payload
        // back at version 0 and let the first autosave write it instead.
        return { payload: legacy, version: 0, updatedAt: legacy.updatedAt };
      }
    },

    async write(
      payload,
      baseVersion,
      editedAt,
    ): Promise<WriteResult<DocumentDraft>> {
      return getDatabase().transaction(
        "rw",
        draftsTable(),
        async (): Promise<WriteResult<DocumentDraft>> => {
          const current = await draftsTable().get(DRAFT_ID);
          const version = current?.version ?? 0;

          if (version !== baseVersion) {
            return {
              kind: "stale",
              stored: current ? toStored(current) : null,
            };
          }

          const next: DocumentDraftRecord = {
            ...payload,
            id: DRAFT_ID,
            version: version + 1,
            updatedAt: editedAt,
          };
          await draftsTable().put(next);

          return { kind: "saved", stored: toStored(next) };
        },
      );
    },
  };
}

/** Reads the draft older builds kept in `localStorage`. */
function readLegacyDraft(): DocumentDraft | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<DocumentDraft> | null;
    if (!parsed || typeof parsed.content !== "string") return null;

    return {
      title: typeof parsed.title === "string" ? parsed.title : "",
      content: parsed.content,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

function clearLegacyDraft(): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    /* A leftover key is harmless: it is ignored once the database has one. */
  }
}
