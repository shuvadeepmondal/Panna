"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import {
  CircleAlert,
  Files,
  Plus,
  RotateCcw,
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
import { DocumentList, type LibraryMode } from "./document-list";
import { DocumentSheet } from "./document-sheet";
import { FolderList } from "./folder-list";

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
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (status === "idle") void load();
  }, [status, load]);

  /**
   * Spends a document or folder chosen in search. It is taken only on the
   * library route, so the narrow rail never opens something meant for the
   * full view — and never takes a note meant for Quick Notes.
   */
  useEffect(() => {
    if (status !== "ready") return;

    const spend = () => {
      const target =
        takeOpenTarget("document", pathname) ??
        takeOpenTarget("folder", pathname);
      if (!target) return;

      if (target.kind === "document") {
        if (!documents.some((document) => document.id === target.id)) return;
        setSelectedFolderId(target.folderId ?? null);
        setOpenId(target.id);
        return;
      }

      setSelectedFolderId(target.id);
    };

    spend();
    return onOpenTarget(spend);
  }, [pathname, status, documents]);

  const activeFolderId =
    selectedFolderId && folders.some((folder) => folder.id === selectedFolderId)
      ? selectedFolderId
      : null;

  const visibleDocuments = useMemo(() => {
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

  const openDocument = openId
    ? (documents.find((document) => document.id === openId) ?? null)
    : null;
  const pendingDelete = pendingDeleteId
    ? (documents.find((document) => document.id === pendingDeleteId) ?? null)
    : null;

  const handleCreate = useCallback(async () => {
    const id = await createDocument(
      mode === "all" ? activeFolderId : null,
    );
    if (id) setOpenId(id);
  }, [createDocument, mode, activeFolderId]);

  const loading = status === "idle" || status === "loading";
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
        <LibraryError onRetry={() => void load()} />
      ) : (
        <DocumentList
          documents={visibleDocuments}
          folders={folders}
          mode={mode}
          loading={loading}
          onCreate={() => void handleCreate()}
          onOpen={setOpenId}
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
        <header className="sticky top-0 z-20 border-b border-line bg-surface px-4 py-3 sm:bg-canvas sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-strong shadow-xs"
              >
                <HeadingIcon size={17} />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-sm font-semibold tracking-tight text-ink">
                  {heading}
                </h1>
                <div className="mt-0.5 h-3.5">
                  {loading ? (
                    <span
                      aria-hidden="true"
                      className="block h-3 w-20 animate-pulse rounded-full bg-surface-sunken"
                    />
                  ) : status === "error" ? (
                    <p className="truncate text-xs text-subtle">
                      Couldn’t load
                    </p>
                  ) : (
                    <p className="truncate text-xs text-subtle">{countLabel}</p>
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
          className={cn(
            "flex shrink-0 items-center justify-between gap-3 border-b border-danger-tint bg-danger-softer px-4 py-2.5 text-xs font-medium text-danger-ink",
            variant === "page" && "sm:px-6 lg:px-8",
          )}
        >
          <span className="min-w-0">{notice}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={dismissNotice}
            className="btn btn-ghost size-7 shrink-0 rounded-lg p-0 text-danger-ink"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {variant === "panel" ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3">
          {folderList && <div className="shrink-0">{folderList}</div>}
          {list}
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6 lg:flex-row lg:gap-6 lg:px-8">
          {folderList && (
            <div className="flex min-h-0 flex-col lg:w-56 lg:shrink-0">
              {folderList}
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">{list}</div>
        </div>
      )}

      {openDocument && (
        <DocumentSheet
          key={openDocument.id}
          document={openDocument}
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

function LibraryError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex animate-rise flex-col items-center gap-4 px-2 py-10 text-center sm:py-14"
    >
      <span
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-2xl bg-danger-softer text-danger"
      >
        <CircleAlert size={22} />
      </span>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-ink sm:text-base">
          We couldn’t open your library
        </p>
        <p className="mx-auto max-w-sm text-xs leading-5 text-muted sm:text-sm sm:leading-6">
          Panna had trouble reading your documents from this device. Your work
          is untouched — give it another try.
        </p>
      </div>
      <button type="button" className="btn btn-soft" onClick={onRetry}>
        <RotateCcw size={16} />
        Retry
      </button>
    </div>
  );
}
