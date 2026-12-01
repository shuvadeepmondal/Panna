/**
 * Local-only persistence for the document being written.
 *
 * Panna keeps the draft on this device only — cloud sync is intentionally
 * out of scope, so nothing here ever leaves the browser.
 */

export interface DocumentDraft {
  /** Plain text title. */
  title: string;
  /** Serialized editor HTML. */
  content: string;
  updatedAt: number;
}

const STORAGE_KEY = "panna:document-draft:v1";

/** Reads the stored draft, returning `null` when there is nothing usable. */
export function readDocumentDraft(): DocumentDraft | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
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

/** Writes the draft. Returns `false` when storage is unavailable or full. */
export function writeDocumentDraft(draft: DocumentDraft): boolean {
  if (typeof window === "undefined") return false;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}
