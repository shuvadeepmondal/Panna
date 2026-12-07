"use client";

import { format, formatDistanceToNow } from "date-fns";
import { FileText, MoreHorizontal, Pin, Search, Star } from "lucide-react";
import { deriveSyncState, useSyncStore } from "../../lib/sync";
import { cn } from "../../lib/utils";
import { IconButton } from "../layout/icon-button";
import { SyncBadge } from "../sync/sync-badge";
import { SyncItemButton } from "../sync/sync-item-button";
import { EmptyState } from "../shared/state-blocks";
import type { Folder, LibraryDocument } from "../../lib/documents";

/** Which slice of the library a screen is showing. */
export type LibraryMode = "all" | "favorites" | "trash";

/** How the library lays its documents out. */
export type LibraryView = "list" | "grid";

/** Which order the library sorts its documents in. */
export type LibrarySort = "edited" | "created" | "alpha";

const PAPER_TINTS: Record<Folder["color"], string> = {
  peach: "bg-peach-100 text-peach-700",
  lavender: "bg-lavender-100 text-lavender-500",
  mint: "bg-mint-100 text-mint-500",
  butter: "bg-butter-100 text-butter-500",
};

const SKELETON_COUNT = 5;

/**
 * Grid view fills whatever width the page actually has — never below
 * 16rem per card, never a forced column count that squeezes cards into
 * narrow slivers on mid-size screens.
 */
const GRID_VIEW_CLASSES =
  "grid gap-3 grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))]";

/** The title a document is known by, never an empty string. */
function documentTitle(document: LibraryDocument): string {
  return document.title.trim() || "Untitled";
}

/** Strictly ordered by the chosen rule — pinned stays a badge, not a jump-the-queue. */
export function sortLibraryDocuments(
  documents: LibraryDocument[],
  sort: LibrarySort,
): LibraryDocument[] {
  const copy = [...documents];
  if (sort === "alpha") {
    return copy.sort((a, b) =>
      documentTitle(a).localeCompare(documentTitle(b), undefined, {
        sensitivity: "base",
      }),
    );
  }
  if (sort === "created") {
    return copy.sort((a, b) => b.createdAt - a.createdAt);
  }
  return copy.sort((a, b) => b.updatedAt - a.updatedAt);
}

interface DocumentListProps {
  documents: LibraryDocument[];
  folders: Folder[];
  mode: LibraryMode;
  loading: boolean;
  onCreate: () => void;
  /** Opens the document in the writing canvas (the sheet, in the trash). */
  onOpen: (id: string) => void;
  /** Opens the actions sheet for one document. */
  onActions: (id: string) => void;
  /** Card grid or compact rows. The narrow rail always uses rows. */
  view?: LibraryView;
  /** The active title search, so an empty result can say what failed. */
  query?: string;
  onClearSearch?: () => void;
}

/**
 * The documents themselves: one compact paper card per document, with the
 * folder tint painted on the sheet. In grid view each document becomes a
 * taller card; in list view pinned documents sit at the top of the list
 * no matter what else is going on.
 */
export function DocumentList({
  documents,
  folders,
  mode,
  loading,
  onCreate,
  onOpen,
  onActions,
  view = "list",
  query = "",
  onClearSearch,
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
        className={cn(
          view === "grid"
            ? GRID_VIEW_CLASSES
            : "flex flex-col gap-2.5",
        )}
      >
        <DocumentSkeletons view={view} />
      </div>
    );
  }

  if (documents.length === 0) {
    if (query.trim() !== "" && onClearSearch) {
      return <SearchEmptyState query={query} onClear={onClearSearch} />;
    }
    return <DocumentEmptyState mode={mode} onCreate={onCreate} />;
  }

  return (
    <ul
      className={cn(
        view === "grid" ? GRID_VIEW_CLASSES : "flex flex-col gap-2.5",
      )}
    >
      {documents.map((document) => {
        const folder =
          folders.find((item) => item.id === document.folderId) ?? null;
        const tint = folder
          ? PAPER_TINTS[folder.color]
          : "bg-cream-200 text-ink-500";
        const title = documentTitle(document);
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
        const absolute = format(
          document.updatedAt,
          "d MMM yyyy, HH:mm",
        );

        if (view === "grid") {
          return (
            <li key={document.id} className="min-w-0">
              <div className="card group relative flex h-full flex-col gap-3 p-4">
                {/* The card opens the document; the controls sit above it. */}
                <button
                  type="button"
                  onClick={() => onOpen(document.id)}
                  aria-label={`Open document ${title}`}
                  className="absolute inset-0 z-0 rounded-xl"
                />

                <div className="flex items-start justify-between gap-2">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none grid size-10 shrink-0 place-items-center rounded-xl",
                      tint,
                    )}
                  >
                    <FileText size={18} />
                  </span>
                  <div className="relative z-10 flex items-center gap-1">
                    {mode !== "trash" && (
                      <SyncItemButton
                        state={syncState}
                        reason={syncReason}
                        itemName={title}
                        onSync={() => void syncOne(document.id)}
                        className="size-8"
                      />
                    )}
                    <IconButton
                      aria-label={`Actions for ${title}`}
                      title="Document actions"
                      onClick={() => onActions(document.id)}
                      className="size-8"
                    >
                      <MoreHorizontal size={16} />
                    </IconButton>
                  </div>
                </div>

                <div className="pointer-events-none min-w-0 flex-1">
                  <div className="flex items-start gap-1.5">
                    <p
                      title={absolute}
                      className="line-clamp-2 min-w-0 flex-1 text-sm leading-5 font-semibold text-ink"
                    >
                      {title}
                    </p>
                    {document.pinned && (
                      <>
                        <Pin
                          aria-hidden="true"
                          size={12}
                          className="mt-0.5 shrink-0 text-primary-strong"
                        />
                        <span className="sr-only">Pinned</span>
                      </>
                    )}
                    {document.favorite && (
                      <>
                        <Star
                          aria-hidden="true"
                          size={12}
                          className="mt-0.5 shrink-0 fill-butter-300 text-butter-400"
                        />
                        <span className="sr-only">Favorite</span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 truncate text-xs text-muted">{meta}</p>
                </div>

                <div className="pointer-events-none flex items-center gap-2 border-t border-line/70 pt-2.5 text-[11px] text-muted">
                  <span className="truncate">
                    {folder ? folder.name : "No folder"}
                  </span>
                  <span className="ml-auto shrink-0">
                    {mode === "trash" ? "Removed" : "Edited"}{" "}
                    {format(document.updatedAt, "d MMM yyyy")}
                  </span>
                </div>
              </div>
            </li>
          );
        }

        return (
          <li key={document.id}>
            <div className="card group relative flex min-h-16 items-center gap-3 p-3">
              {/* The whole row opens the document; the sync and actions
                  controls sit above it as siblings, never nested in a button. */}
              <button
                type="button"
                onClick={() => onOpen(document.id)}
                aria-label={`Open document ${title}`}
                className="absolute inset-0 z-0 rounded-xl"
              />

              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none grid size-9 shrink-0 place-items-center rounded-lg",
                  tint,
                )}
              >
                <FileText size={16} />
              </span>

              <div className="pointer-events-none min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="min-w-0 truncate text-sm font-semibold text-ink">
                    {title}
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
                <p className="mt-0.5 truncate text-xs text-muted">{meta}</p>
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
                    itemName={title}
                    onSync={() => void syncOne(document.id)}
                    className="relative z-10"
                  />
                </>
              )}

              <IconButton
                aria-label={`Actions for ${title}`}
                title="Document actions"
                onClick={() => onActions(document.id)}
                className="relative z-10 shrink-0 transition-opacity sm:pointer-fine:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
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
function DocumentSkeletons({ view }: { view: LibraryView }) {
  if (view === "grid") {
    return (
      <div aria-hidden="true" className="contents">
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <div key={index} className="card h-36 animate-pulse p-4">
            <span className="block size-10 rounded-xl bg-surface-sunken" />
            <span className="mt-3 block h-3.5 w-2/3 rounded-full bg-surface-sunken" />
            <span className="mt-2 block h-3 w-1/3 rounded-full bg-surface-sunken" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="flex flex-col gap-2.5">
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div
          key={index}
          className="card flex min-h-16 animate-pulse items-center gap-3 p-3"
        >
          <span className="size-9 shrink-0 rounded-lg bg-surface-sunken" />
          <div className="min-w-0 flex-1 space-y-2">
            <span className="block h-3.5 w-2/3 rounded-full bg-surface-sunken" />
            <span className="block h-3 w-1/3 rounded-full bg-surface-sunken" />
          </div>
          <span className="size-8 shrink-0 rounded-lg bg-surface-sunken" />
        </div>
      ))}
    </div>
  );
}

/** The search came back empty: say what was searched, offer a way out. */
function SearchEmptyState({
  query,
  onClear,
}: {
  query: string;
  onClear: () => void;
}) {
  const trimmed = query.trim();
  const shown = trimmed.length > 40 ? `${trimmed.slice(0, 40)}…` : trimmed;

  return (
    <EmptyState
      icon={Search}
      title={`No documents match “${shown}”`}
      description="Search looks at document titles only. Try another word, or clear the search to see every document again."
      action={
        <button type="button" className="btn btn-soft mt-1" onClick={onClear}>
          Clear search
        </button>
      }
    />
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
    <EmptyState
      icon={FileText}
      title={heading}
      description={description}
      action={
        mode === "all" ? (
          <button type="button" className="btn btn-soft mt-1" onClick={onCreate}>
            New document
          </button>
        ) : null
      }
    />
  );
}
