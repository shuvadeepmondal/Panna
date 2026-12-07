"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  Files,
  LayoutGrid,
  List,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { onOpenTarget, takeOpenTarget } from "../../lib/open-target";
import { useSearchStore } from "../../lib/search-store";
import { cn } from "../../lib/utils";
import { IconButton } from "../layout/icon-button";
import { useLibraryStore } from "../../lib/library-store";
import { ConfirmDialog } from "./confirm-dialog";
import {
  DocumentList,
  sortLibraryDocuments,
  type LibraryMode,
  type LibrarySort,
  type LibraryView,
} from "./document-list";
import { DocumentSheet } from "./document-sheet";
import { FolderList } from "./folder-list";
import { ErrorState } from "../shared/state-blocks";
import { PannaLoader } from "../shared/panna-loader";

interface DocumentLibraryProps {
  mode: LibraryMode;
  /** `panel` is the narrow desktop rail, `page` is a full route. */
  variant?: "page" | "panel";
}

const MODE_TITLES: Record<LibraryMode, string> = {
  all: "Library",
  favorites: "Favorites",
  trash: "Trash",
};

const MODE_ICONS: Record<LibraryMode, typeof Files> = {
  all: Files,
  favorites: Star,
  trash: Trash2,
};

/**
 * The document library: folders on one side, documents on the other, and
 * every management action one tap away. The same component fills the
 * desktop rail or a whole route, so phone and desktop never drift apart.
 */
export function DocumentLibrary({
  mode,
  variant = "page",
}: DocumentLibraryProps) {
  const status = useLibraryStore((state) => state.status);
  const folders = useLibraryStore((state) => state.folders);
  const documents = useLibraryStore((state) => state.documents);
  const notice = useLibraryStore((state) => state.notice);
  const load = useLibraryStore((state) => state.load);
  const dismissNotice = useLibraryStore((state) => state.dismissNotice);
  const createDocument = useLibraryStore((state) => state.createDocument);
  const purgeDocument = useLibraryStore((state) => state.purgeDocument);
  const openSearch = useSearchStore((state) => state.openSearch);

  const pathname = usePathname();
  const router = useRouter();
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  /* The workspace controls — search, sort and view — belong to the full
     page only; the narrow rail keeps its plain, always-on list. */
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<LibrarySort>("edited");
  const [view, setView] = useState<LibraryView>("grid");

  useEffect(() => {
    if (status === "idle") void load();
  }, [status, load]);

  /**
   * Spends a folder chosen in search. It is taken only on the library
   * route, so the narrow rail never opens something meant for the full
   * view — and never takes a note meant for Quick Notes. Documents have
   * a route of their own now and are opened straight away by search.
   */
  useEffect(() => {
    if (status !== "ready") return;

    const spend = () => {
      const target = takeOpenTarget("folder", pathname);
      if (!target) return;
      setSelectedFolderId(target.id);
    };

    spend();
    return onOpenTarget(spend);
  }, [pathname, status]);

  const activeFolderId =
    selectedFolderId && folders.some((folder) => folder.id === selectedFolderId)
      ? selectedFolderId
      : null;

  /** Everything the current mode and folder hold, before any search. */
  const scopedDocuments = useMemo(() => {
    if (mode === "trash") {
      return documents.filter((document) => document.deletedAt !== null);
    }

    const live = documents.filter((document) => document.deletedAt === null);
    if (mode === "favorites") {
      return live.filter((document) => document.favorite);
    }
    return activeFolderId
      ? live.filter((document) => document.folderId === activeFolderId)
      : live;
  }, [documents, mode, activeFolderId]);

  /** The scoped list, narrowed by the title search and put in order. */
  const visibleDocuments = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matched =
      needle === ""
        ? scopedDocuments
        : scopedDocuments.filter((document) =>
            (document.title.trim() || "Untitled")
              .toLowerCase()
              .includes(needle),
          );

    return sortLibraryDocuments(matched, sort);
  }, [scopedDocuments, query, sort]);

  const sheetDocument = openId
    ? (documents.find((document) => document.id === openId) ?? null)
    : null;
  const pendingDelete = pendingDeleteId
    ? (documents.find((document) => document.id === pendingDeleteId) ?? null)
    : null;

  /**
   * A live document opens in the writing canvas — its own route, its own
   * id, its own words. The trash keeps its sheet instead, because a
   * deleted document is acted on rather than written in.
   */
  const openDocument = useCallback(
    (id: string) => {
      if (mode === "trash") {
        setOpenId(id);
        return;
      }
      void router.push(`/document/${id}`);
    },
    [mode, router],
  );

  const handleCreate = useCallback(async () => {
    const id = await createDocument(
      mode === "all" ? activeFolderId : null,
    );
    if (id) {
      setOpenId(null);
      void router.push(`/document/${id}`);
    }
  }, [createDocument, mode, activeFolderId, router]);

  const loading = status === "idle" || status === "loading";
  /**
   * The very first read of the library: nothing is on screen yet, so
   * there is no shape to sketch with skeletons and the branded mark
   * carries the wait instead. Once anything is stored, the row
   * skeletons take over so a reload never jumps the layout.
   */
  const firstLoad = loading && documents.length === 0 && folders.length === 0;
  const activeFolder = activeFolderId
    ? (folders.find((folder) => folder.id === activeFolderId) ?? null)
    : null;
  const heading =
    mode === "all" ? (activeFolder?.name ?? MODE_TITLES.all) : MODE_TITLES[mode];
  const HeadingIcon = MODE_ICONS[mode];

  const countLabel = `${visibleDocuments.length} ${visibleDocuments.length === 1 ? "document" : "documents"}`;

  const list = (
    <>
      {status === "error" ? (
        <ErrorState
          title="We couldn’t open your library"
          description="Panna had trouble reading your documents from this device. Your work is untouched — give it another try."
          onRetry={() => void load()}
        />
      ) : (
        <DocumentList
          documents={visibleDocuments}
          folders={folders}
          mode={mode}
          loading={loading}
          onCreate={() => void handleCreate()}
          onOpen={openDocument}
          onActions={setOpenId}
          view={variant === "page" ? view : "list"}
          query={variant === "page" ? query : ""}
          onClearSearch={
            variant === "page" ? () => setQuery("") : undefined
          }
        />
      )}
    </>
  );

  const folderList =
    mode === "all" ? (
      <FolderList
        folders={folders}
        documents={documents}
        selectedId={activeFolderId}
        onSelect={setSelectedFolderId}
        loading={loading}
        className={variant === "panel" ? "max-h-56" : "max-h-56 lg:max-h-none"}
      />
    ) : null;

  return (
    <div
      className={cn(
        "flex w-full flex-col",
        variant === "page" ? "min-h-full" : "min-h-0 flex-1",
      )}
    >
      {variant === "panel" ? (
        <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line px-5">
          <h2 className="truncate text-[15px] font-semibold tracking-tight text-ink">
            {heading}
          </h2>
          <div className="flex items-center gap-0.5">
            <IconButton
              aria-label="Search documents"
              title="Search documents"
              onClick={openSearch}
            >
              <Search size={17} />
            </IconButton>
            <IconButton
              aria-label="New document"
              title="New document"
              disabled={loading}
              onClick={() => void handleCreate()}
            >
              <Plus size={17} />
            </IconButton>
          </div>
        </header>
      ) : (
        <header className="sticky top-0 z-20 h-16 shrink-0 border-b border-line bg-surface sm:bg-canvas">
          <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-ink shadow-xs"
              >
                <HeadingIcon size={17} />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
                  {heading}
                </h1>
                <div className="mt-0.5 h-3.5">
                  {loading ? (
                    <span
                      aria-hidden="true"
                      className="block h-3 w-20 animate-pulse rounded-full bg-surface-sunken"
                    />
                  ) : status === "error" ? (
                    <p className="truncate text-xs text-muted">
                      Couldn’t load
                    </p>
                  ) : (
                    <p className="truncate text-xs text-muted">{countLabel}</p>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleCreate()}
              disabled={loading}
              className="btn btn-primary h-9 shrink-0 px-3.5 text-sm"
            >
              <Plus size={17} strokeWidth={2.5} />
              <span className="hidden sm:inline">New document</span>
            </button>
          </div>
        </header>
      )}

      {notice && (
        <div
          role="status"
          className="shrink-0 border-b border-danger-tint bg-danger-softer text-xs font-medium text-danger-ink"
        >
          <div
            className={cn(
              "flex w-full items-center justify-between gap-3 py-2.5",
              variant === "page"
                ? "mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8"
                : "px-4",
            )}
          >
            <span className="min-w-0">{notice}</span>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={dismissNotice}
              className="btn btn-ghost size-8 shrink-0 rounded-lg p-0 text-danger-ink"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {variant === "panel" ? (
        firstLoad ? (
          <div className="flex min-h-40 flex-1 items-center justify-center px-3 py-6">
            <PannaLoader size="sm" label="Loading your library" />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3">
            {folderList && <div className="shrink-0">{folderList}</div>}
            {list}
          </div>
        )
      ) : (
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <LibraryToolbar
            query={query}
            onQueryChange={setQuery}
            sort={sort}
            onSortChange={setSort}
            view={view}
            onViewChange={setView}
            disabled={loading}
          />

          {firstLoad ? (
            <div className="flex min-h-72 flex-1 items-center justify-center py-10">
              <PannaLoader
                size="md"
                showWordmark
                caption="Opening your library…"
                label="Loading your library"
              />
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-6">
              {folderList && (
                <div className="flex min-h-0 flex-col lg:w-56 lg:shrink-0">
                  {folderList}
                </div>
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <h2 className="sr-only">Documents</h2>
                {list}
              </div>
            </div>
          )}
        </div>
      )}

      {sheetDocument && (
        <DocumentSheet
          key={sheetDocument.id}
          document={sheetDocument}
          folders={folders}
          onClose={() => setOpenId(null)}
          onDeleteForever={(id) => {
            setOpenId(null);
            setPendingDeleteId(id);
          }}
        />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title={
          pendingDelete
            ? `Delete “${pendingDelete.title.trim() || "Untitled"}” for good?`
            : "Delete document"
        }
        description="This removes the document from this device for good. It can’t be restored afterwards."
        confirmLabel="Delete forever"
        destructive
        onConfirm={() => {
          const id = pendingDelete?.id ?? null;
          setPendingDeleteId(null);
          if (id) void purgeDocument(id);
        }}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  );
}

interface LibraryToolbarProps {
  query: string;
  onQueryChange: (value: string) => void;
  sort: LibrarySort;
  onSortChange: (value: LibrarySort) => void;
  view: LibraryView;
  onViewChange: (value: LibraryView) => void;
  disabled?: boolean;
}

const SORT_OPTIONS: { value: LibrarySort; label: string }[] = [
  { value: "edited", label: "Recently Edited" },
  { value: "created", label: "Recently Created" },
  { value: "alpha", label: "Alphabetical" },
];

/**
 * The library's workspace bar: a title search, the sort rule and the
 * grid/list switch, side by side. It sits above the folders and the
 * documents so it reads as one control strip rather than three gadgets,
 * and it never carries an action that belongs in the page header.
 */
function LibraryToolbar({
  query,
  onQueryChange,
  sort,
  onSortChange,
  view,
  onViewChange,
  disabled = false,
}: LibraryToolbarProps) {
  return (
    <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative min-w-0 flex-1 sm:max-w-md">
        <Search
          size={15}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-400"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          aria-label="Search document titles"
          placeholder="Search by title…"
          disabled={disabled}
          className="input h-9 py-0 pr-9 pl-9 text-sm"
        />
        {query !== "" && (
          <button
            type="button"
            aria-label="Clear search"
            title="Clear search"
            onClick={() => onQueryChange("")}
            className="absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-ink-400 transition-colors hover:bg-surface-sunken hover:text-ink-700"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:w-44 sm:flex-none">
          <select
            value={sort}
            onChange={(event) => onSortChange(event.target.value as LibrarySort)}
            aria-label="Sort documents"
            disabled={disabled}
            className="input h-9 appearance-none py-0 pr-8 pl-3 text-sm font-medium"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={14}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted"
          />
        </div>

        <div
          role="group"
          aria-label="View"
          className="flex shrink-0 items-center rounded-xl border border-line bg-surface p-0.5 shadow-xs"
        >
          <button
            type="button"
            aria-label="Grid view"
            aria-pressed={view === "grid"}
            title="Grid view"
            disabled={disabled}
            onClick={() => onViewChange("grid")}
            className={cn(
              "grid size-8 place-items-center rounded-lg transition-colors",
              view === "grid"
                ? "bg-primary-soft text-primary-ink"
                : "text-ink-500 hover:text-ink-800",
            )}
          >
            <LayoutGrid size={15} />
          </button>
          <button
            type="button"
            aria-label="List view"
            aria-pressed={view === "list"}
            title="List view"
            disabled={disabled}
            onClick={() => onViewChange("list")}
            className={cn(
              "grid size-8 place-items-center rounded-lg transition-colors",
              view === "list"
                ? "bg-primary-soft text-primary-ink"
                : "text-ink-500 hover:text-ink-800",
            )}
          >
            <List size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
