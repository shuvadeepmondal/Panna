"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CircleAlert,
  Clock,
  CornerDownLeft,
  FileText,
  FolderOpen,
  RotateCcw,
  Search,
  SearchX,
  Sparkles,
  StickyNote,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { armOpenTarget } from "../../lib/open-target";
import { useSearchStore } from "../../lib/search-store";
import {
  buildSnippet,
  clearRecentSearches,
  highlight,
  loadRecentSearches,
  parseTerms,
  rememberSearch,
  runSearch,
  type SearchHit,
  type SearchKind,
} from "../../lib/search";

/** Long enough that a burst of typing is one search, short enough to feel live. */
const DEBOUNCE_MS = 180;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface KindMeta {
  label: string;
  icon: LucideIcon;
  tint: string;
  badge: string;
}

const KIND_META: Record<SearchKind, KindMeta> = {
  document: {
    label: "Document",
    icon: FileText,
    tint: "bg-peach-100 text-peach-600",
    badge: "bg-peach-50 text-peach-700",
  },
  note: {
    label: "Note",
    icon: StickyNote,
    tint: "bg-butter-100 text-butter-500",
    badge: "bg-butter-100 text-ink-700",
  },
  folder: {
    label: "Folder",
    icon: FolderOpen,
    tint: "bg-lavender-100 text-lavender-500",
    badge: "bg-lavender-100 text-ink-700",
  },
};

/**
 * The one search box in Panna. Mounted once, above every route, and only
 * rendered while it is open — so every opening starts with a clean query,
 * clean results and focus already sitting in the field.
 */
export function SearchDialog() {
  const open = useSearchStore((state) => state.open);
  const closeSearch = useSearchStore((state) => state.closeSearch);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.metaKey && !event.ctrlKey) return;
      if (event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      useSearchStore.getState().toggleSearch();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (!open) return null;
  return <SearchPanel onClose={closeSearch} />;
}

/** The last search that came back, so a rerender never shows a stale answer. */
interface Settled {
  query: string;
  attempt: number;
  ok: boolean;
  hits: SearchHit[];
}

type Status = "idle" | "loading" | "ready" | "error";

function SearchPanel({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [settled, setSettled] = useState<Settled | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const [activeKey, setActiveKey] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const listId = useId();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadRecentSearches().then(
      (queries) => {
        if (!cancelled) setRecent(queries);
      },
      () => {
        if (!cancelled) setRecent([]);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  /* One search per settled query, debounced so typing stays responsive. */
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === "") return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      runSearch(trimmed).then(
        (hits) => {
          if (!cancelled) setSettled({ query: trimmed, attempt, ok: true, hits });
        },
        () => {
          if (!cancelled) {
            setSettled({ query: trimmed, attempt, ok: false, hits: [] });
          }
        },
      );
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, attempt]);

  /**
   * Escape and Tab belong to this dialog and to nothing behind it, so they
   * are taken during the capture phase — a sheet left open underneath must
   * never close itself because the search box asked to be dismissed.
   */
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        event.preventDefault();
        if (query.trim() !== "") setQuery("");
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

      event.stopPropagation();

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

    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [query, onClose]);

  const trimmed = query.trim();
  const terms = parseTerms(query);
  const current =
    settled && settled.query === trimmed && settled.attempt === attempt
      ? settled
      : null;

  const status: Status =
    trimmed === ""
      ? "idle"
      : current
        ? current.ok
          ? "ready"
          : "error"
        : "loading";
  const hits = current && current.ok ? current.hits : [];

  const results = hits.map((hit) => ({ key: `${hit.kind}:${hit.id}`, hit }));
  const foundAt = results.findIndex((result) => result.key === activeKey);
  const activeIndex = results.length === 0 ? -1 : foundAt === -1 ? 0 : foundAt;
  const activeId =
    activeIndex === -1 ? undefined : `${listId}-option-${activeIndex}`;

  const clearQuery = () => {
    setQuery("");
    setActiveKey("");
    inputRef.current?.focus();
  };

  const openHit = (hit: SearchHit) => {
    void rememberSearch(trimmed);
    onClose();

    // A document has a writing canvas of its own: open it there, straight
    // away, rather than parking it in a list.
    if (hit.kind === "document") {
      void router.push(`/document/${hit.id}`);
      return;
    }

    const route = hit.kind === "note" ? "/quick-notes" : "/library";

    armOpenTarget({
      kind: hit.kind,
      id: hit.id,
      route,
      folderId: null,
    });
    if (pathname !== route) void router.push(route);
  };

  const handleFieldKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      const result = results[activeIndex];
      if (!result) return;
      event.preventDefault();
      openHit(result.hit);
      return;
    }

    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    if (results.length === 0) return;

    event.preventDefault();
    const delta = event.key === "ArrowDown" ? 1 : -1;
    const next = (activeIndex + delta + results.length) % results.length;
    setActiveKey(results[next].key);
  };

  const handleRetry = () => {
    setAttempt((value) => value + 1);
  };

  const forgetRecents = () => {
    setRecent([]);
    void clearRecentSearches();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-overlay px-4 pt-[8vh] sm:pt-[12vh]"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="flex max-h-[84dvh] w-full max-w-xl animate-rise flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-xl"
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-line px-4">
          <Search
            size={17}
            className="shrink-0 text-muted"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            autoComplete="off"
            spellCheck={false}
            aria-expanded={results.length > 0}
            aria-controls={results.length > 0 ? listId : undefined}
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            aria-label="Search documents, folders and notes"
            placeholder="Search documents, folders and notes…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveKey("");
            }}
            onKeyDown={handleFieldKeyDown}
            className="h-14 min-w-0 flex-1 border-0 bg-transparent text-[15px] text-ink placeholder:text-ink-400 focus:outline-none"
          />
          {query !== "" && (
            <button
              type="button"
              aria-label="Clear search"
              title="Clear search"
              onClick={clearQuery}
              className="btn btn-ghost size-9 shrink-0 rounded-xl p-0 text-ink-400 hover:text-ink-700"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {status === "loading" && <SearchSkeleton />}

          {status === "error" && <SearchError onRetry={handleRetry} />}

          {status === "ready" && hits.length === 0 && (
            <NoResults query={trimmed} />
          )}

          {status === "idle" && (
            <RecentList
              recent={recent}
              onPick={(value) => {
                setActiveKey("");
                setQuery(value);
                inputRef.current?.focus();
              }}
              onClear={forgetRecents}
            />
          )}

          {results.length > 0 && (
            <ul
              id={listId}
              role="listbox"
              aria-label="Search results"
              className="flex flex-col gap-1 p-2"
            >
              {results.map((result, index) => (
                <ResultOption
                  key={result.key}
                  id={`${listId}-option-${index}`}
                  hit={result.hit}
                  terms={terms}
                  active={index === activeIndex}
                  onPick={() => openHit(result.hit)}
                  onHover={() => setActiveKey(result.key)}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="hidden shrink-0 items-center justify-between gap-3 border-t border-line px-4 py-2 text-[11px] text-muted sm:flex">
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <ArrowUp size={12} aria-hidden="true" />
              <ArrowDown size={12} aria-hidden="true" />
              to navigate
            </span>
            <span className="flex items-center gap-1">
              <CornerDownLeft size={12} aria-hidden="true" />
              to open
            </span>
          </span>
          <span className="truncate">
            {status === "ready"
              ? `${hits.length} ${hits.length === 1 ? "result" : "results"}`
              : "Search stays on this device"}
          </span>
        </div>
      </div>
    </div>
  );
}

function ResultOption({
  id,
  hit,
  terms,
  active,
  onPick,
  onHover,
}: {
  id: string;
  hit: SearchHit;
  terms: string[];
  active: boolean;
  onPick: () => void;
  onHover: () => void;
}) {
  const meta = KIND_META[hit.kind];
  const Icon = meta.icon;
  const snippet = buildSnippet(hit.text, terms);

  return (
    <li
      id={id}
      role="option"
      aria-selected={active}
      className={cn(
        "flex w-full items-start rounded-xl transition-colors",
        active ? "bg-primary-soft" : "hover:bg-surface-sunken",
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        onClick={onPick}
        onMouseEnter={onHover}
        className="flex w-full items-start gap-3 px-2.5 py-2.5 text-left"
      >
        <span
          aria-hidden="true"
          className={cn(
            "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg",
            meta.tint,
          )}
        >
          <Icon size={15} />
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
              <Highlighted
                value={hit.title}
                terms={terms}
                fallback="Untitled"
              />
            </span>
            <span
              className={cn(
                "max-w-[8.5rem] shrink-0 truncate rounded-full px-2 py-0.5 text-[10px] font-semibold",
                meta.badge,
              )}
            >
              {`${meta.label} · ${hit.location}`}
            </span>
          </span>

          {snippet !== "" && (
            <span className="mt-1 line-clamp-2 block text-xs leading-5 text-muted">
              <Highlighted value={snippet} terms={terms} />
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

function Highlighted({
  value,
  terms,
  fallback = "",
}: {
  value: string;
  terms: string[];
  fallback?: string;
}) {
  if (value.trim() === "") return <>{fallback}</>;

  return (
    <>
      {highlight(value, terms).map((segment, index) =>
        segment.match ? (
          <mark
            key={index}
            className="rounded-[2px] bg-butter-200 px-0.5 text-ink"
          >
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}

function RecentList({
  recent,
  onPick,
  onClear,
}: {
  recent: string[];
  onPick: (value: string) => void;
  onClear: () => void;
}) {
  return (
    <div className="p-2">
      {recent.length > 0 && (
        <>
          <div className="flex items-center justify-between px-2.5 py-1">
            <p className="text-xs font-semibold text-muted">Recent searches</p>
            <button
              type="button"
              onClick={onClear}
              className="rounded-md px-1.5 py-0.5 text-xs font-medium text-muted transition-colors hover:text-ink"
            >
              Clear
            </button>
          </div>
          <ul className="mt-1 flex flex-col gap-0.5">
            {recent.map((value) => (
              <li key={value}>
                <button
                  type="button"
                  onClick={() => onPick(value)}
                  className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left text-sm text-ink-700 transition-colors hover:bg-surface-sunken"
                >
                  <Clock
                    size={15}
                    className="shrink-0 text-muted"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 truncate">{value}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <div
        className={cn(
          "mt-2 flex items-start gap-2.5 rounded-xl px-3 py-2.5",
          recent.length > 0 ? "bg-surface-sunken" : "bg-lavender-50",
        )}
      >
        <Sparkles
          size={15}
          className={cn(
            "mt-0.5 shrink-0",
            recent.length > 0 ? "text-muted" : "text-lavender-500",
          )}
          aria-hidden="true"
        />
        <p className="text-xs leading-5 text-ink-600">
          {recent.length > 0
            ? "Search looks through titles, document text, notes and folder names."
            : "Start typing to search document titles and text, Quick Notes and folder names. Everything stays on this device."}
        </p>
      </div>
    </div>
  );
}

function SearchSkeleton() {
  return (
    <div
      role="status"
      aria-label="Searching"
      aria-busy="true"
      className="flex flex-col gap-1 p-2"
    >
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="flex animate-pulse items-start gap-3 rounded-xl px-2.5 py-2.5"
        >
          <span className="size-8 shrink-0 rounded-lg bg-surface-sunken" />
          <span className="min-w-0 flex-1 space-y-1.5 pt-0.5">
            <span className="block h-3.5 w-1/2 rounded-full bg-surface-sunken" />
            <span className="block h-3 w-4/5 rounded-full bg-surface-sunken" />
          </span>
        </div>
      ))}
    </div>
  );
}

function NoResults({ query }: { query: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <span
        aria-hidden="true"
        className="grid size-11 place-items-center rounded-2xl bg-surface-sunken text-muted"
      >
        <SearchX size={20} />
      </span>
      <p className="text-sm font-semibold text-ink">
        {`No matches for “${query}”`}
      </p>
      <p className="max-w-xs text-xs leading-5 text-muted">
        Try another word — search looks through titles, document text, notes
        and folder names.
      </p>
    </div>
  );
}

function SearchError({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 px-6 py-10 text-center"
    >
      <span
        aria-hidden="true"
        className="grid size-11 place-items-center rounded-2xl bg-danger-softer text-danger"
      >
        <CircleAlert size={20} />
      </span>
      <p className="text-sm font-semibold text-ink">Search couldn’t finish</p>
      <p className="max-w-xs text-xs leading-5 text-muted">
        Panna had trouble reading your library from this device. Nothing was
        lost — give it another try.
      </p>
      <button type="button" className="btn btn-soft mt-1" onClick={onRetry}>
        <RotateCcw size={15} />
        Retry
      </button>
    </div>
  );
}
