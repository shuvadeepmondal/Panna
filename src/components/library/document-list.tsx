"use client";

import { formatDistanceToNow } from "date-fns";
import { FileText, MoreHorizontal, Pin, Star } from "lucide-react";
import { deriveSyncState, useSyncStore } from "../../lib/sync";
import { cn } from "../../lib/utils";
import { IconButton } from "../layout/icon-button";
import { SyncBadge } from "../sync/sync-badge";
import { SyncItemButton } from "../sync/sync-item-button";
import type { Folder, LibraryDocument } from "../../lib/documents";

/** Which slice of the library a screen is showing. */
export type LibraryMode = "all" | "favorites" | "trash";

const PAPER_TINTS: Record<Folder["color"], string> = {
  peach: "bg-peach-100 text-peach-700",
  lavender: "bg-lavender-100 text-lavender-500",
  mint: "bg-mint-100 text-mint-500",
  butter: "bg-butter-100 text-butter-500",
};

const SKELETON_COUNT = 5;

interface DocumentListProps {
  documents: LibraryDocument[];
  folders: Folder[];
  mode: LibraryMode;
  loading: boolean;
  onCreate: () => void;
  onOpen: (id: string) => void;
}

/**
 * The documents themselves: one compact paper card per document, with the
 * folder tint painted on the sheet. Pinned documents sit at the top of the
 * list no matter what else is going on.
 */
export function DocumentList({
  documents,
  folders,
  mode,
  loading,
  onCreate,
  onOpen,
}: DocumentListProps) {
  const online = useSyncStore((state) => state.online);
  const inFlight = useSyncStore((state) => state.inFlight);
  const failures = useSyncStore((state) => state.failures);
  const syncOne = useSyncStore((state) => state.syncOne);

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading documents"
        aria-busy="true"
        className="flex flex-col gap-2.5"
      >
        <DocumentSkeletons />
      </div>
    );
  }

  if (documents.length === 0) {
    return <DocumentEmptyState mode={mode} onCreate={onCreate} />;
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {documents.map((document) => {
        const folder =
          folders.find((item) => item.id === document.folderId) ?? null;
        const tint = folder
          ? PAPER_TINTS[folder.color]
          : "bg-cream-200 text-ink-500";
        const title = document.title.trim();
        const edited = formatDistanceToNow(document.updatedAt, {
          addSuffix: true,
        });
        const meta =
          mode === "trash"
            ? `deleted ${formatDistanceToNow(
                document.deletedAt ?? document.updatedAt,
                { addSuffix: true },
              )}`
            : folder
              ? `${folder.name} · ${edited}`
              : edited;
        const syncState = deriveSyncState(document, {
          online,
          inFlight,
          failures,
        });
        const syncReason = failures[document.id] ?? null;

        return (
          <li key={document.id}>
            <div className="card group flex min-h-16 items-center gap-3 p-3">
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-lg",
                  tint,
                )}
              >
                <FileText size={16} />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="min-w-0 truncate text-sm font-semibold text-ink">
                    {title || "Untitled"}
                  </p>
                  {document.pinned && (
                    <>
                      <Pin
                        aria-hidden="true"
                        size={12}
                        className="shrink-0 text-primary-strong"
                      />
                      <span className="sr-only">Pinned</span>
                    </>
                  )}
                  {document.favorite && (
                    <>
                      <Star
                        aria-hidden="true"
                        size={12}
                        className="shrink-0 fill-butter-300 text-butter-400"
                      />
                      <span className="sr-only">Favorite</span>
                    </>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-subtle">{meta}</p>
              </div>

              {mode !== "trash" && (
                <>
                  <SyncBadge
                    state={syncState}
                    reason={syncReason}
                    className="hidden sm:inline-flex"
                  />
                  <SyncItemButton
                    state={syncState}
                    reason={syncReason}
                    itemName={title || "Untitled"}
                    onSync={() => void syncOne(document.id)}
                  />
                </>
              )}

              <IconButton
                aria-label={`Actions for ${title || "Untitled"}`}
                title="Document actions"
                onClick={() => onOpen(document.id)}
                className="shrink-0 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
              >
                <MoreHorizontal size={18} />
              </IconButton>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Skeletons share the real row's box, so nothing moves when data lands. */
function DocumentSkeletons() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2.5">
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div
          key={index}
          className="card flex min-h-16 animate-pulse items-center gap-3 p-3"
        >
          <span className="size-9 shrink-0 rounded-lg bg-surface-sunken" />
          <div className="min-w-0 flex-1 space-y-2">
            <span className="block h-3.5 w-1/2 rounded-full bg-surface-sunken" />
            <span className="block h-3 w-1/3 rounded-full bg-surface-sunken" />
          </div>
          <span className="size-9 shrink-0 rounded-xl bg-surface-sunken" />
        </div>
      ))}
    </div>
  );
}

function DocumentEmptyState({
  mode,
  onCreate,
}: {
  mode: LibraryMode;
  onCreate: () => void;
}) {
  const copy: Record<LibraryMode, { heading: string; description: string }> = {
    all: {
      heading: "No documents yet",
      description: "Notes you write will show up here.",
    },
    favorites: {
      heading: "No favorites yet",
      description:
        "Star a document you keep reaching for and it will gather here.",
    },
    trash: {
      heading: "Trash is empty",
      description:
        "Deleted documents wait here until you restore them or remove them for good.",
    },
  };

  const { heading, description } = copy[mode];

  return (
    <div className="flex animate-rise flex-col items-center gap-3 px-4 py-10 text-center sm:py-14">
      <span
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary-strong"
      >
        <FileText size={22} />
      </span>
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-semibold text-ink sm:text-base">{heading}</p>
        <p className="mx-auto max-w-64 text-xs leading-5 text-muted sm:text-sm sm:leading-6">
          {description}
        </p>
      </div>
      {mode === "all" && (
        <button type="button" className="btn btn-soft mt-1" onClick={onCreate}>
          New document
        </button>
      )}
    </div>
  );
}
