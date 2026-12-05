"use client";

import { useState } from "react";
import { Check, FolderPlus, Pencil, Trash2, X } from "lucide-react";
import { cn } from "../../lib/utils";
import { IconButton } from "../layout/icon-button";
import { useLibraryStore } from "../../lib/library-store";
import type { Folder, LibraryDocument } from "../../lib/documents";
import { ConfirmDialog } from "./confirm-dialog";

const FOLDER_DOTS: Record<Folder["color"], string> = {
  peach: "bg-peach-400",
  lavender: "bg-lavender-400",
  mint: "bg-mint-400",
  butter: "bg-butter-400",
};

interface FolderListProps {
  folders: Folder[];
  documents: LibraryDocument[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  loading?: boolean;
  className?: string;
}

/**
 * The folder rail: pick a folder to filter the list, make a new one, or
 * tidy up an existing one. Deleting a folder only moves its documents back
 * to the top level — a folder is a label, never a second trash can.
 */
export function FolderList({
  folders,
  documents,
  selectedId,
  onSelect,
  loading = false,
  className,
}: FolderListProps) {
  const createFolder = useLibraryStore((state) => state.createFolder);
  const renameFolder = useLibraryStore((state) => state.renameFolder);
  const deleteFolder = useLibraryStore((state) => state.deleteFolder);

  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Folder | null>(null);

  const liveDocuments = documents.filter(
    (document) => document.deletedAt === null,
  );
  const countFor = (folderId: string) =>
    liveDocuments.filter((document) => document.folderId === folderId).length;

  const stopCreating = () => {
    setCreating(false);
    setDraft("");
  };

  const submitCreate = () => {
    const name = draft.trim();
    if (name !== "") void createFolder(name);
    stopCreating();
  };

  const stopRenaming = () => {
    setRenamingId(null);
    setRenameDraft("");
  };

  const submitRename = () => {
    if (renamingId && renameDraft.trim() !== "") {
      void renameFolder(renamingId, renameDraft.trim());
    }
    stopRenaming();
  };

  const handleCancelDelete = () => setPendingDelete(null);
  const handleConfirmDelete = () => {
    const folder = pendingDelete;
    setPendingDelete(null);
    if (!folder) return;
    void deleteFolder(folder.id);
    if (selectedId === folder.id) onSelect(null);
  };

  const rowClassName = (selected: boolean) =>
    cn(
      "flex h-9 w-full items-center gap-2 rounded-xl text-sm transition-colors",
      selected
        ? "bg-primary-soft font-semibold text-primary-ink"
        : "text-ink-700 hover:bg-surface hover:text-ink-900",
    );

  return (
    <section
      aria-label="Folders"
      className={cn("flex min-h-0 flex-col gap-1.5", className)}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 pl-3">
        <h2 className="truncate text-xs font-semibold text-muted">Folders</h2>
        <IconButton
          aria-label="New folder"
          title="New folder"
          onClick={() => {
            setRenamingId(null);
            setCreating(true);
          }}
          className="size-8"
        >
          <FolderPlus size={15} />
        </IconButton>
      </div>

      <ul className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-1 pb-1">
        {loading && <FolderSkeletons />}

        {!loading && (
          <>
            <li>
              <button
                type="button"
                onClick={() => {
                  stopRenaming();
                  onSelect(null);
                }}
                aria-current={selectedId === null ? "true" : undefined}
                className={cn(rowClassName(selectedId === null), "px-3")}
              >
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full bg-ink-300"
                />
                <span className="min-w-0 truncate">All documents</span>
                <span className="ml-auto pl-2 text-xs font-medium tabular-nums text-muted">
                  {liveDocuments.length}
                </span>
              </button>
            </li>

            {folders.map((folder) => {
              const selected = selectedId === folder.id;
              const renaming = renamingId === folder.id;

              return (
                <li key={folder.id}>
                  {renaming ? (
                    <form
                      className="flex items-center gap-1.5 px-1.5"
                      onSubmit={(event) => {
                        event.preventDefault();
                        submitRename();
                      }}
                    >
                      <input
                        autoFocus
                        value={renameDraft}
                        onChange={(event) => setRenameDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            event.preventDefault();
                            stopRenaming();
                          }
                        }}
                        aria-label="Folder name"
                        className="input h-9 min-w-0 flex-1 px-2.5 text-sm"
                      />
                      <button
                        type="submit"
                        aria-label="Save folder name"
                        className="btn btn-ghost size-8 shrink-0 rounded-lg p-0 text-primary-ink"
                      >
                        <Check size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel rename"
                        onClick={stopRenaming}
                        className="btn btn-ghost size-8 shrink-0 rounded-lg p-0"
                      >
                        <X size={15} />
                      </button>
                    </form>
                  ) : (
                    <div
                      className={cn(
                        "group flex items-center gap-1 pr-1.5 transition-colors",
                        selected && "bg-primary-soft rounded-xl",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          stopRenaming();
                          onSelect(folder.id);
                        }}
                        aria-current={selected ? "true" : undefined}
                        className={cn(
                          rowClassName(selected),
                          "min-w-0 flex-1 px-3",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "size-2.5 shrink-0 rounded-full",
                            FOLDER_DOTS[folder.color],
                          )}
                        />
                        <span className="min-w-0 truncate">{folder.name}</span>
                        <span className="ml-auto pl-2 text-xs font-medium tabular-nums text-muted">
                          {countFor(folder.id)}
                        </span>
                      </button>

                      <span className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:pointer-fine:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                        <IconButton
                          aria-label={`Rename ${folder.name}`}
                          title="Rename folder"
                          onClick={() => {
                            stopCreating();
                            setRenamingId(folder.id);
                            setRenameDraft(folder.name);
                          }}
                          className="size-8"
                        >
                          <Pencil size={13} />
                        </IconButton>
                        <IconButton
                          aria-label={`Delete ${folder.name}`}
                          title="Delete folder"
                          onClick={() => {
                            stopCreating();
                            setPendingDelete(folder);
                          }}
                          className="size-8"
                        >
                          <Trash2 size={13} />
                        </IconButton>
                      </span>
                    </div>
                  )}
                </li>
              );
            })}

            {creating && (
              <li>
                <form
                  className="flex items-center gap-1.5 px-1.5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    submitCreate();
                  }}
                >
                  <input
                    autoFocus
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        event.preventDefault();
                        stopCreating();
                      }
                    }}
                    placeholder="Folder name"
                    aria-label="New folder name"
                    className="input h-9 min-w-0 flex-1 px-2.5 text-sm"
                  />
                  <button
                    type="submit"
                    aria-label="Create folder"
                    className="btn btn-ghost size-8 shrink-0 rounded-lg p-0 text-primary-ink"
                  >
                    <Check size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label="Cancel"
                    onClick={stopCreating}
                    className="btn btn-ghost size-8 shrink-0 rounded-lg p-0"
                  >
                    <X size={15} />
                  </button>
                </form>
              </li>
            )}

            {folders.length === 0 && !creating && (
              <li>
                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="flex h-9 w-full items-center gap-2 rounded-xl px-3 text-sm text-ink-500 transition-colors hover:bg-surface hover:text-ink-800"
                >
                  <FolderPlus size={15} className="shrink-0" />
                  <span className="truncate">New folder</span>
                </button>
              </li>
            )}
          </>
        )}
      </ul>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={
          pendingDelete ? `Delete “${pendingDelete.name}”?` : "Delete folder"
        }
        description="The folder goes away, but the documents inside it move back to the top level — nothing is deleted."
        confirmLabel="Delete folder"
        destructive
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
      />
    </section>
  );
}

/** Row-sized skeletons so the rail never jumps when folders land. */
function FolderSkeletons() {
  return (
    <>
      {Array.from({ length: 3 }, (_, index) => (
        <li key={index} aria-hidden="true">
          <div className="flex h-9 animate-pulse items-center gap-2 rounded-xl px-3">
            <span className="size-2.5 shrink-0 rounded-full bg-surface-sunken" />
            <span className="h-3 flex-1 rounded-full bg-surface-sunken" />
            <span className="h-3 w-4 rounded-full bg-surface-sunken" />
          </div>
        </li>
      ))}
    </>
  );
}
