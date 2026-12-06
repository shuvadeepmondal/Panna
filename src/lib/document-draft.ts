/**
 * The orphan draft: writing that never belonged to a document.
 *
 * Panna used to keep whatever was on the canvas in one scratch record —
 * a single draft, shared by every visit to the editor. Documents now own
 * their own title and content, so that scratch record has no home of its
 * own. Rather than leave the words stranded, the first visit to the home
 * dashboard adopts them into a brand-new library document, exactly once.
 *
 * The adoption and the removal of the draft run in one transaction, so a
 * document is never created twice and the words are never dropped.
 * Everything here stays on the device.
 */

import {
  createDocument,
  type LibraryDocument,
} from "./documents";
import { getDatabase, table } from "./db";

/** The writing an orphan draft carries: a heading and serialized HTML. */
interface OrphanDraft {
  title: string;
  content: string;
  updatedAt: number;
}

/** How a draft is stored: the draft itself plus its write counter. */
interface DocumentDraftRecord extends OrphanDraft {
  id: string;
  version: number;
}

/** The writing canvas kept exactly one draft, so it keeps one id. */
const DRAFT_ID = "current";
const LEGACY_STORAGE_KEY = "panna:document-draft:v1";

const draftsTable = () => table<DocumentDraftRecord, string>("drafts");
const documentsTable = () => table<LibraryDocument, string>("documents");

/** An empty paragraph or a blank heading is not worth a document. */
function isBlank(draft: OrphanDraft): boolean {
  const text = draft.content
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .trim();
  return draft.title.trim() === "" && text === "";
}

/** Reads the draft out of the database, moving a legacy one in first. */
async function readDraft(): Promise<OrphanDraft | null> {
  const record = await draftsTable().get(DRAFT_ID);
  if (record) {
    return {
      title: record.title,
      content: record.content,
      updatedAt: record.updatedAt,
    };
  }

  const legacy = readLegacyDraft();
  if (!legacy) return null;

  // Move it into the database first, so the adoption below can treat the
  // draft and its removal as one atomic step.
  try {
    await draftsTable().put({ ...legacy, id: DRAFT_ID, version: 1 });
  } catch {
    // The move failed: leave the legacy copy where it is and try again
    // on the next visit rather than adopting half a record.
    return null;
  }

  return legacy;
}

/**
 * Turns the stranded draft into a real library document, once.
 *
 * Returns the document that was created, or `null` when there was nothing
 * worth keeping — a blank draft is simply cleared away. Safe to call on
 * every visit: once the draft is gone there is nothing left to adopt.
 */
export async function adoptOrphanDraft(): Promise<LibraryDocument | null> {
  const draft = await readDraft();
  if (!draft) return null;

  if (isBlank(draft)) {
    await draftsTable().delete(DRAFT_ID);
    clearLegacyDraft();
    return null;
  }

  return getDatabase().transaction(
    "rw",
    draftsTable(),
    documentsTable(),
    async (): Promise<LibraryDocument | null> => {
      const current = await draftsTable().get(DRAFT_ID);
      // Another tab adopted it first: this visit creates nothing.
      if (!current) return null;

      const stampedAt = current.updatedAt || Date.now();
      const document = await createDocument({
        title: current.title,
        content: current.content,
        createdAt: stampedAt,
        updatedAt: stampedAt,
      });

      await draftsTable().delete(DRAFT_ID);
      clearLegacyDraft();
      return document;
    },
  );
}

/** Reads the draft older builds kept in `localStorage`. */
function readLegacyDraft(): OrphanDraft | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<OrphanDraft> | null;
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
