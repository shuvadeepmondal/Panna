"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  Files,
  Folder,
  FolderInput,
  Info,
  PenLine,
  Pin,
  PinOff,
  RotateCcw,
  Star,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "../../lib/utils";
import { useLibraryStore } from "../../lib/library-store";
import type {
  Folder as LibraryFolder,
  LibraryDocument,
} from "../../lib/documents";
import { ItemInfoPanel } from "../info/item-info";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface DocumentSheetProps {
  document: LibraryDocument;
  folders: LibraryFolder[];
  onClose: () => void;
  /** Handed up so the caller can ask for confirmation first. */
  onDeleteForever: (id: string) => void;
}

/**
 * Everything a document can do, in one place: a sheet that rises from the
 * bottom on a phone and centres itself on a desktop. Favorites and pins are
 * separate rows because they are separate ideas — one gathers documents you
 * love, the other keeps a document at the top of its list.
 */
export function DocumentSheet({
  document: doc,
  folders,
  onClose,
  onDeleteForever,
}: DocumentSheetProps) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<"actions" | "move" | "info">("actions");
  const [title, setTitle] = useState(doc.title);
  /**
   * Where the current title write to *this device* has got to. Driven by
   * the store's own result, so the Info panel never claims a save that
   * did not land — and never says anything about the cloud.
   */
  const [titleSave, setTitleSave] = useState<"saved" | "saving" | "error">(
    "saved",
  );

  const renameDocument = useLibraryStore((state) => state.renameDocument);
  const moveDocument = useLibraryStore((state) => state.moveDocument);
  const setFavorite = useLibraryStore((state) => state.setFavorite);
  const setPinned = useLibraryStore((state) => state.setPinned);
  const duplicateDocument = useLibraryStore((state) => state.duplicateDocument);
  const trashDocument = useLibraryStore((state) => state.trashDocument);
  const restoreDocument = useLibraryStore((state) => state.restoreDocument);

  const isTrashed = doc.deletedAt !== null;
  const currentFolder = folders.find((folder) => folder.id === doc.folderId);

  useEffect(() => {
    // The trashed sheet has no name field to land on, so it takes the
    // panel itself — either way focus enters the dialog instead of
    // staying out on the page behind it.
    if (isTrashed) panelRef.current?.focus();
    else nameRef.current?.focus();
  }, [isTrashed]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (view !== "actions") setView("actions");
        else onClose();
        return;
      }

      if (event.key !== "Tab") return;

      const panel = panelRef.current;
      if (!panel) return;

      const focusable = [
        ...panel.querySelectorAll<HTMLElement>(FOCUSABLE),
      ].filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const inside = active instanceof Node && panel.contains(active);

      if (event.shiftKey && (active === first || !inside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !inside)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, view]);

  const handleTitleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    setTitle(value);
    setTitleSave("saving");
    void renameDocument(doc.id, value).then(() => {
      // The store clears its notice on success and raises it on failure,
      // so this reads back the real outcome of the write just issued.
      setTitleSave(
        useLibraryStore.getState().notice ? "error" : "saved",
      );
    });
  };

  const handleMoveTo = (folderId: string | null) => {
    void moveDocument(doc.id, folderId);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-overlay p-0 sm:items-center sm:p-6"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-label={
          view === "move"
            ? "Move to folder"
            : view === "info"
              ? "Document info"
              : "Document actions"
        }
        className="flex max-h-[92dvh] w-full max-w-lg animate-rise flex-col overflow-hidden rounded-t-3xl border border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-xl sm:rounded-2xl sm:pb-0"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            {view !== "actions" && (
              <button
                type="button"
                aria-label="Back to actions"
                onClick={() => setView("actions")}
                className="btn btn-ghost size-9 shrink-0 rounded-xl p-0 text-ink-500"
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-muted">
              <span
                aria-hidden="true"
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  isTrashed ? "bg-ink-300" : "bg-peach-400",
                )}
              />
              <span className="truncate">
                {view === "move"
                  ? "Move to folder"
                  : view === "info"
                    ? "Document info"
                    : "Document"}
              </span>
            </span>
          </div>

          <button
            type="button"
            aria-label="Close"
            title="Close"
            onClick={onClose}
            className="btn btn-ghost size-9 shrink-0 rounded-xl p-0 text-ink-500"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          {view === "move" ? (
            <div
              className="flex flex-col gap-0.5"
              role="group"
              aria-label="Choose a folder"
            >
              <SheetAction
                icon={Files}
                label="No folder"
                pressed={doc.folderId === null}
                onClick={() => handleMoveTo(null)}
              />
              {folders.map((folder) => (
                <SheetAction
                  key={folder.id}
                  icon={Folder}
                  label={folder.name}
                  pressed={doc.folderId === folder.id}
                  onClick={() => handleMoveTo(folder.id)}
                />
              ))}
              {folders.length === 0 && (
                <p className="px-3 py-2 text-sm leading-6 text-muted">
                  No folders yet — make one in the library first.
                </p>
              )}
            </div>
          ) : view === "info" ? (
            <ItemInfoPanel
              kind="document"
              id={doc.id}
              title={doc.title}
              createdAt={doc.createdAt}
              updatedAt={doc.updatedAt}
              lastSyncedAt={doc.lastSyncedAt ?? null}
              localPhase={titleSave}
            />
          ) : (
            <>
              {!isTrashed && (
                <div>
                  <label htmlFor="panna-document-name" className="sr-only">
                    Document name
                  </label>
                  <input
                    id="panna-document-name"
                    ref={nameRef}
                    value={title}
                    onChange={handleTitleChange}
                    placeholder="Untitled"
                    className="w-full rounded-lg bg-transparent p-0 text-lg font-bold tracking-tight text-ink placeholder:font-semibold placeholder:text-ink-400"
                  />
                  <p className="mt-1.5 truncate text-xs text-muted">
                    {currentFolder ? currentFolder.name : "No folder"} · edited{" "}
                    {formatDistanceToNow(doc.updatedAt, { addSuffix: true })}
                  </p>
                </div>
              )}

              <div
                className="flex flex-col gap-0.5"
                role="group"
                aria-label="Document actions"
              >
                {isTrashed ? (
                  <>
                    <SheetAction
                      icon={RotateCcw}
                      label="Restore document"
                      onClick={() => {
                        void restoreDocument(doc.id);
                        onClose();
                      }}
                    />
                    <SheetAction
                      icon={Info}
                      label="Document info"
                      onClick={() => setView("info")}
                    />
                    <SheetAction
                      icon={Trash2}
                      label="Delete forever"
                      danger
                      onClick={() => {
                        onDeleteForever(doc.id);
                        onClose();
                      }}
                    />
                  </>
                ) : (
                  <>
                    <SheetAction
                      icon={PenLine}
                      label="Open in editor"
                      onClick={() => {
                        onClose();
                        void router.push(`/document/${doc.id}`);
                      }}
                    />
                    <SheetAction
                      icon={Star}
                      label={
                        doc.favorite ? "Remove favorite" : "Add to favorites"
                      }
                      pressed={doc.favorite}
                      onClick={() => void setFavorite(doc.id, !doc.favorite)}
                    />
                    <SheetAction
                      icon={doc.pinned ? PinOff : Pin}
                      label={doc.pinned ? "Unpin document" : "Pin to top"}
                      pressed={doc.pinned}
                      onClick={() => void setPinned(doc.id, !doc.pinned)}
                    />
                    <SheetAction
                      icon={FolderInput}
                      label="Move to folder"
                      hint={currentFolder ? currentFolder.name : "No folder"}
                      onClick={() => setView("move")}
                    />
                    <SheetAction
                      icon={Info}
                      label="Document info"
                      onClick={() => setView("info")}
                    />
                    <SheetAction
                      icon={Copy}
                      label="Duplicate document"
                      onClick={() => {
                        void duplicateDocument(doc.id);
                        onClose();
                      }}
                    />
                    <SheetAction
                      icon={Trash2}
                      label="Move to trash"
                      danger
                      onClick={() => {
                        void trashDocument(doc.id);
                        onClose();
                      }}
                    />
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {!isTrashed && view === "actions" && (
          <div className="flex shrink-0 justify-end border-t border-line px-4 py-3">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-primary h-9 px-4 text-sm"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface SheetActionProps {
  icon: LucideIcon;
  label: string;
  hint?: string;
  danger?: boolean;
  pressed?: boolean;
  onClick: () => void;
}

function SheetAction({
  icon: Icon,
  label,
  hint,
  danger = false,
  pressed,
  onClick,
}: SheetActionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
        danger
          ? "text-danger-ink hover:bg-danger-softer"
          : "text-ink-700 hover:bg-surface-sunken hover:text-ink-900",
      )}
    >
      <Icon
        size={17}
        className={cn(
          "shrink-0",
          danger
            ? "text-danger"
            : pressed
              ? "text-primary-strong"
              : "text-ink-500",
        )}
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hint && (
        <span className="shrink-0 text-xs font-medium text-muted">{hint}</span>
      )}
      {pressed && (
        <span aria-hidden="true" className="shrink-0 text-primary-strong">
          <Check size={15} />
        </span>
      )}
    </button>
  );
}
