"use client";

import { useCallback, useEffect, useState } from "react";
import { CircleAlert, Plus, RotateCcw, StickyNote } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "../../lib/utils";
import {
  armQuickNoteCreate,
  createQuickNote,
  loadQuickNotes,
  sortQuickNotes,
  takeQuickNoteCreate,
  writeQuickNotes,
  type QuickNote,
} from "../../lib/quick-notes";
import { NoteDialog } from "./note-dialog";
import { NOTE_TINTS } from "./note-tints";

type Status = "loading" | "ready" | "error";

/** Skeletons match the real card box, so nothing shifts when notes arrive. */
const SKELETON_COUNT = 6;
const CARD_GRID =
  "grid gap-4 grid-cols-[repeat(auto-fill,minmax(16rem,1fr))]";

/**
 * Quick Notes: the light counterpart to the document editor.
 *
 * Plain text in, plain text out — no rich text, no measuring, no toolbar —
 * so creating and opening a note stays instant on desktop and Android.
 * Notes are read from and written to the shared local storage layer.
 */
export function QuickNotes() {
  const [status, setStatus] = useState<Status>("loading");
  const [notes, setNotes] = useState<QuickNote[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  /**
   * Reads storage and reports back through a promise callback, so the
   * effect body itself never pushes state around.
   */
  const runLoad = useCallback(() => {
    void loadQuickNotes().then(
      (stored) => {
        const loaded = sortQuickNotes(stored);
        // A "New note" asked for elsewhere in the app is spent here when
        // Quick Notes itself was not on screen to hear the request.
        if (takeQuickNoteCreate()) {
          const note = createQuickNote(loaded);
          setNotes([note, ...loaded]);
          setFreshId(note.id);
          setOpenId(note.id);
        } else {
          setNotes(loaded);
        }
        setStatus("ready");
      },
      () => {
        setStatus("error");
      },
    );
  }, []);

  useEffect(() => {
    runLoad();
  }, [runLoad]);

  const handleRetry = () => {
    setStatus("loading");
    runLoad();
  };

  const persist = useCallback((next: QuickNote[]) => {
    setNotes(next);
    setSaveFailed(!writeQuickNotes(next));
  }, []);

  const openNote = openId
    ? (notes.find((note) => note.id === openId) ?? null)
    : null;

  const handleCreate = useCallback(() => {
    const note = createQuickNote(notes);
    persist([note, ...notes]);
    setFreshId(note.id);
    setOpenId(note.id);
  }, [notes, persist]);

  // The sidebar's "New note" action reaches us as this event when Quick
  // Notes is already on screen, and as an armed flag spent on load when
  // it is not.
  useEffect(() => {
    const handleRequest = () => {
      if (!takeQuickNoteCreate()) return;
      if (status !== "ready") {
        armQuickNoteCreate();
        return;
      }
      handleCreate();
    };

    window.addEventListener("panna:create-note", handleRequest);
    return () => window.removeEventListener("panna:create-note", handleRequest);
  }, [handleCreate, status]);

  const handleOpen = (id: string) => {
    setFreshId(null);
    setOpenId(id);
  };

  const handleChange = (
    patch: Partial<Pick<QuickNote, "title" | "body" | "color">>,
  ) => {
    if (!openId) return;
    const next = notes.map((note) =>
      note.id === openId ? { ...note, ...patch, updatedAt: Date.now() } : note,
    );
    persist(sortQuickNotes(next));
  };

  const handleDelete = (id: string) => {
    persist(notes.filter((note) => note.id !== id));
    setFreshId(null);
    setOpenId(null);
  };

  const handleClose = () => {
    // A note that was created and never written on is put away again,
    // so the grid never fills up with blank cards.
    if (openId && openId === freshId) {
      const note = notes.find((item) => item.id === openId);
      if (note && note.title.trim() === "" && note.body.trim() === "") {
        persist(notes.filter((item) => item.id !== openId));
      }
    }
    setFreshId(null);
    setOpenId(null);
  };

  const countLabel =
    status === "ready"
      ? `${notes.length} ${notes.length === 1 ? "note" : "notes"}`
      : null;

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-surface px-4 py-3 sm:bg-canvas sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-peach-600 shadow-xs"
            >
              <StickyNote size={17} />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-tight text-ink">
                Quick Notes
              </h1>
              <div className="mt-0.5 h-3.5">
                {status === "loading" && (
                  <span
                    aria-hidden="true"
                    className="block h-3 w-16 animate-pulse rounded-full bg-surface-sunken"
                  />
                )}
                {status === "ready" && countLabel && (
                  <p className="truncate text-xs text-subtle">{countLabel}</p>
                )}
                {status === "error" && (
                  <p className="truncate text-xs text-subtle">Couldn’t load</p>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            aria-label="New note"
            onClick={handleCreate}
            disabled={status !== "ready"}
            className="btn btn-primary h-9 shrink-0 px-3.5 text-sm"
          >
            <Plus size={17} strokeWidth={2.5} />
            <span className="hidden sm:inline">New note</span>
          </button>
        </div>
      </header>

      <div
        className={cn(
          "mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-8",
          status !== "ready" || notes.length === 0
            ? "flex flex-1 flex-col justify-center"
            : null,
        )}
      >
        {status === "loading" && (
          <div role="status" aria-label="Loading quick notes" className="w-full">
            <NoteSkeletons />
          </div>
        )}

        {status === "error" && <NoteErrorState onRetry={handleRetry} />}

        {status === "ready" && notes.length === 0 && (
          <NoteEmptyState onCreate={handleCreate} />
        )}

        {status === "ready" && notes.length > 0 && (
          <ul className={CARD_GRID}>
            {notes.map((note) => (
              <li key={note.id} className="min-w-0">
                <NoteCard note={note} onOpen={() => handleOpen(note.id)} />
              </li>
            ))}
          </ul>
        )}
      </div>

      {openNote && (
        <NoteDialog
          note={openNote}
          saveFailed={saveFailed}
          onChange={handleChange}
          onClose={handleClose}
          onDelete={() => handleDelete(openNote.id)}
        />
      )}
    </div>
  );
}

function NoteSkeletons() {
  return (
    <div aria-hidden="true" className={CARD_GRID}>
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div
          key={index}
          className="card flex min-h-[10rem] animate-pulse flex-col gap-3 p-4"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="h-4 w-1/2 rounded-full bg-surface-sunken" />
            <span className="size-2 shrink-0 rounded-full bg-surface-sunken" />
          </div>
          <span className="h-3 w-full rounded-full bg-surface-sunken" />
          <span className="h-3 w-4/5 rounded-full bg-surface-sunken" />
          <span className="mt-auto h-3 w-24 rounded-full bg-surface-sunken" />
        </div>
      ))}
    </div>
  );
}

function NoteCard({ note, onOpen }: { note: QuickNote; onOpen: () => void }) {
  const tint = NOTE_TINTS[note.color];
  const title = note.title.trim();
  const body = note.body.trim();

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open note ${title || "Untitled note"}`}
      className={cn(
        "card card-hover flex min-h-[10rem] w-full flex-col gap-3 p-4 text-left",
        tint.card,
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-semibold text-ink">
          {title || "Untitled note"}
        </span>
        <span
          aria-hidden="true"
          className={cn("mt-1 size-2 shrink-0 rounded-full", tint.dot)}
        />
      </span>

      <span
        className={cn(
          "line-clamp-3 min-h-[4.5rem] text-sm leading-6",
          body ? "text-ink-600" : "text-ink-400",
        )}
      >
        {body || "Empty note"}
      </span>

      <span className="mt-auto flex items-center gap-1.5 text-[11px] font-medium text-subtle">
        {formatDistanceToNow(note.updatedAt, { addSuffix: true })}
      </span>
    </button>
  );
}

function NoteEmptyState({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex animate-rise flex-col items-center gap-5 px-2 py-10 text-center sm:py-14">
      <StationeryDoodle />

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-bold tracking-tight text-ink sm:text-xl">
          Your little thoughts go here!
        </h2>
        <p className="mx-auto max-w-sm text-sm leading-6 text-muted">
          Capture ideas, reminders and random thoughts before they disappear.
        </p>
      </div>

      <button type="button" className="btn btn-primary" onClick={onCreate}>
        <Plus size={18} strokeWidth={2.5} />
        Create your first note
      </button>
    </div>
  );
}

function NoteErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex animate-rise flex-col items-center gap-4 px-2 py-10 text-center sm:py-14">
      <span
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-2xl bg-peach-100 text-peach-600"
      >
        <CircleAlert size={22} />
      </span>

      <div className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-ink sm:text-lg">
          We couldn’t open your notes
        </h2>
        <p className="mx-auto max-w-sm text-sm leading-6 text-muted">
          Panna had trouble reading them from this device. Your other work is
          untouched — give it another try.
        </p>
      </div>

      <button type="button" className="btn btn-soft" onClick={onRetry}>
        <RotateCcw size={16} />
        Retry
      </button>
    </div>
  );
}

/** A small stationery doodle: a note, a pencil and a couple of sparkles. */
function StationeryDoodle() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 168 124"
      className="h-28 w-40 sm:h-32 sm:w-44"
      fill="none"
    >
      {/* Sheet tucked behind the note */}
      <rect
        x="36"
        y="16"
        width="76"
        height="76"
        rx="12"
        transform="rotate(-8 74 54)"
        className="fill-mint-100 stroke-mint-300"
        strokeWidth="2"
      />

      {/* The note itself */}
      <rect
        x="44"
        y="30"
        width="76"
        height="76"
        rx="12"
        className="fill-peach-50 stroke-peach-300"
        strokeWidth="2"
      />

      {/* Ruled lines */}
      <path
        d="M58 54h48M58 70h38M58 86h26"
        className="stroke-ink-300"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Pencil */}
      <g transform="translate(112 78) rotate(42)">
        <rect
          x="-9"
          y="0"
          width="9"
          height="13"
          rx="3"
          className="fill-peach-200 stroke-peach-300"
          strokeWidth="2"
        />
        <rect
          x="0"
          y="0"
          width="30"
          height="13"
          rx="2"
          className="fill-butter-100 stroke-butter-300"
          strokeWidth="2"
        />
        <path
          d="M30 0 46 6.5 30 13Z"
          className="fill-peach-300 stroke-peach-400"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M40.5 3.7 46 6.5 40.5 9.3Z" className="fill-ink-300" />
      </g>

      {/* Sparkles */}
      <path
        d="M138 27.5 140.8 34.3 147.6 37.1 140.8 39.9 138 46.7 135.2 39.9 128.4 37.1 135.2 34.3Z"
        className="fill-peach-100 stroke-peach-300"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M24 88 26 93 31 95 26 97 24 102 22 97 17 95 22 93Z"
        className="fill-mint-100 stroke-mint-300"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
