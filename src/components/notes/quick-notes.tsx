"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CircleAlert, Plus, RotateCcw, StickyNote } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { onOpenTarget, takeOpenTarget } from "../../lib/open-target";
import { cn } from "../../lib/utils";
import {
  createAutosave,
  type Autosave,
  type AutosavePhase,
} from "../../lib/autosave";
import {
  armQuickNoteCreate,
  createQuickNote,
  deleteQuickNote,
  isBlankQuickNote,
  loadQuickNotes,
  quickNoteAdapter,
  sortQuickNotes,
  takeQuickNoteCreate,
  type QuickNote,
} from "../../lib/quick-notes";
import {
  deriveSyncState,
  useSyncStore,
  type SyncState,
} from "../../lib/sync";
import { NoteDialog } from "./note-dialog";
import { NOTE_TINTS } from "./note-tints";
import { SyncItemButton } from "../sync/sync-item-button";

type Status = "loading" | "ready" | "error";

const NOTE_SAVE_DELAY_MS = 700;

/** Skeletons match the real card box, so nothing shifts when notes arrive. */
const SKELETON_COUNT = 6;
const CARD_GRID =
  "grid gap-4 grid-cols-[repeat(auto-fill,minmax(16rem,1fr))]";

/**
 * Quick Notes: the light counterpart to the document editor.
 *
 * Plain text in, plain text out — no rich text, no measuring, no toolbar —
 * so creating and opening a note stays instant on desktop and Android.
 * Notes are read from and written to the shared local database, and the
 * open one is saved through the same autosave engine as the document.
 */
export function QuickNotes() {
  const [status, setStatus] = useState<Status>("loading");
  const [notes, setNotes] = useState<QuickNote[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [dialogState, setDialogState] = useState<{
    id: string;
    phase: AutosavePhase;
  } | null>(null);

  const online = useSyncStore((state) => state.online);
  const inFlight = useSyncStore((state) => state.inFlight);
  const failures = useSyncStore((state) => state.failures);
  const syncOne = useSyncStore((state) => state.syncOne);

  /** Latest list, so the autosave never reaches into a stale closure. */
  const notesRef = useRef<QuickNote[]>(notes);
  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  const controllerRef = useRef<Autosave<QuickNote> | null>(null);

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

  const pathname = usePathname();

  /**
   * Spends a note chosen in search, but only once the list is on screen and
   * only on this route — the library rail listens too, and must never take
   * a note that belongs here.
   */
  useEffect(() => {
    if (status !== "ready") return;

    const spend = () => {
      const target = takeOpenTarget("note", pathname);
      if (!target) return;
      if (!notes.some((note) => note.id === target.id)) return;

      setFreshId(null);
      setOpenId(target.id);
    };

    spend();
    return onOpenTarget(spend);
  }, [pathname, status, notes]);

  const handleRetry = () => {
    setStatus("loading");
    runLoad();
  };

  /* One autosave for the note on screen, created and dropped with it. */
  useEffect(() => {
    if (!openId) return;

    const autosave = createAutosave<QuickNote>({
      adapter: quickNoteAdapter(openId),
      delayMs: NOTE_SAVE_DELAY_MS,
      onConflict: (stored) => {
        setNotes((previous) =>
          sortQuickNotes(
            previous.map((note) =>
              note.id === openId ? stored.payload : note,
            ),
          ),
        );
      },
    });

    controllerRef.current = autosave;
    const unsubscribe = autosave.subscribe((phase) =>
      setDialogState({ id: openId, phase }),
    );

    let cancelled = false;

    autosave.restore().then(
      (stored) => {
        if (cancelled || stored) return;
        // Nothing stored yet — this is a new note, so write it now and
        // give the rest of the session a version to write against.
        const current = notesRef.current.find((note) => note.id === openId);
        if (current) {
          autosave.schedule(current, current.updatedAt);
          void autosave.flush();
        }
      },
      () => {
        if (!cancelled) setDialogState({ id: openId, phase: "error" });
      },
    );

    return () => {
      cancelled = true;
      unsubscribe();
      controllerRef.current = null;
      void autosave.dispose();
    };
  }, [openId]);

  /* Anything still pending goes out when the tab or app goes away. */
  useEffect(() => {
    const flush = () => {
      void controllerRef.current?.flush();
    };

    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, []);

  const openNote = openId
    ? (notes.find((note) => note.id === openId) ?? null)
    : null;

  /** A phase left over from another note must never leak into this one. */
  const dialogPhase =
    dialogState && dialogState.id === openId ? dialogState.phase : "saved";

  const handleCreate = useCallback(() => {
    // Tapping "New note" again swaps out a fresh note nobody has written
    // on, so the grid never stacks up blank cards.
    const staleId =
      freshId && notes.some((note) => note.id === freshId && isBlankQuickNote(note))
        ? freshId
        : null;
    const base = staleId
      ? notes.filter((note) => note.id !== staleId)
      : notes;

    const note = createQuickNote(base);
    setNotes([note, ...base]);
    setFreshId(note.id);
    setOpenId(note.id);

    if (staleId) {
      const stale = controllerRef.current;
      void (async () => {
        try {
          await stale?.dispose();
          await deleteQuickNote(staleId);
        } catch {
          /* A blank note left behind is harmless and pruned next time. */
        }
      })();
    }
  }, [notes, freshId]);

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
    const sorted = sortQuickNotes(next);
    setNotes(sorted);

    const updated = sorted.find((note) => note.id === openId);
    if (updated) controllerRef.current?.schedule(updated, updated.updatedAt);
  };

  const handleDelete = (id: string) => {
    const controller = controllerRef.current;
    controllerRef.current = null;

    setFreshId(null);
    setOpenId(null);
    setNotes((previous) => previous.filter((note) => note.id !== id));

    void (async () => {
      try {
        await controller?.dispose();
        await deleteQuickNote(id);
      } catch {
        /* The card is already gone from the screen; storage keeps it. */
      }
    })();
  };

  const handleClose = () => {
    const controller = controllerRef.current;
    const prunedId =
      openId && openId === freshId && notes.some(
        (note) => note.id === openId && isBlankQuickNote(note),
      )
        ? openId
        : null;

    setFreshId(null);
    setOpenId(null);

    if (prunedId) {
      setNotes((previous) =>
        previous.filter((note) => note.id !== prunedId),
      );
    }

    void (async () => {
      try {
        await controller?.dispose();
        if (prunedId) await deleteQuickNote(prunedId);
      } catch {
        /* A blank note left behind is harmless and pruned next time. */
      }
    })();
  };

  const handleDialogRetry = () => {
    controllerRef.current?.retry();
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
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-strong shadow-xs"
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

      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8">
        {status === "loading" && (
          <div
            role="status"
            aria-label="Loading quick notes"
            aria-busy="true"
            className="w-full"
          >
            <NoteSkeletons />
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-1 flex-col justify-center">
            <NoteErrorState onRetry={handleRetry} />
          </div>
        )}

        {status === "ready" && notes.length === 0 && (
          <div className="flex flex-1 flex-col justify-center">
            <NoteEmptyState onCreate={handleCreate} />
          </div>
        )}

        {status === "ready" && notes.length > 0 && (
          <ul className={CARD_GRID}>
            {notes.map((note) => (
              <li key={note.id} className="min-w-0">
                <NoteCard
                  note={note}
                  onOpen={() => handleOpen(note.id)}
                  syncState={deriveSyncState(note, {
                    online,
                    inFlight,
                    failures,
                  })}
                  syncReason={failures[note.id] ?? null}
                  onSync={() => void syncOne(note.id)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {openNote && (
        <NoteDialog
          note={openNote}
          phase={dialogPhase}
          onRetry={handleDialogRetry}
          onChange={handleChange}
          onClose={handleClose}
          onDelete={() => handleDelete(openNote.id)}
        />
      )}
    </div>
  );
}

/**
 * The skeleton mirrors the real card box for box — same row heights, same
 * body block, same footer — so the grid lands at exactly the height it will
 * keep once the notes arrive.
 */
function NoteSkeletons() {
  return (
    <div aria-hidden="true" className={CARD_GRID}>
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div
          key={index}
          className="card flex min-h-[10rem] animate-pulse flex-col gap-3 p-4"
        >
          <div className="flex h-5 items-start justify-between gap-2">
            <span className="h-4 w-1/2 rounded-full bg-surface-sunken" />
            <span className="size-2 shrink-0 rounded-full bg-surface-sunken" />
          </div>
          <div className="min-h-[4.5rem]">
            <span className="block h-3 w-full rounded-full bg-surface-sunken" />
            <span className="mt-2 block h-3 w-4/5 rounded-full bg-surface-sunken" />
          </div>
          <div className="mt-auto flex h-4 items-center">
            <span className="h-3 w-24 rounded-full bg-surface-sunken" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NoteCard({
  note,
  onOpen,
  syncState,
  syncReason,
  onSync,
}: {
  note: QuickNote;
  onOpen: () => void;
  syncState: SyncState;
  syncReason: string | null;
  onSync: () => void;
}) {
  const tint = NOTE_TINTS[note.color];
  const title = note.title.trim();
  const body = note.body.trim();
  const name = title || "Untitled note";

  return (
    <div
      className={cn(
        "card card-hover relative flex min-h-[10rem] w-full flex-col gap-3 p-4",
        tint.card,
      )}
    >
      {/* The card itself stays one big tap target; the sync control
          sits above it as a sibling, never nested inside a button. */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open note ${name}`}
        className="absolute inset-0 z-0 rounded-xl"
      />

      <span className="pointer-events-none flex h-5 items-start justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-semibold text-ink">
          {name}
        </span>
        <span
          aria-hidden="true"
          className={cn("mt-1 size-2 shrink-0 rounded-full", tint.dot)}
        />
      </span>

      <span
        className={cn(
          "pointer-events-none line-clamp-3 min-h-[4.5rem] text-sm leading-6",
          body ? "text-ink-600" : "text-ink-400",
        )}
      >
        {body || "Empty note"}
      </span>

      <span className="pointer-events-none mt-auto flex h-4 items-center gap-1.5 text-[11px] font-medium text-subtle">
        {formatDistanceToNow(note.updatedAt, { addSuffix: true })}
      </span>

      <SyncItemButton
        state={syncState}
        reason={syncReason}
        itemName={name}
        onSync={onSync}
        className="absolute right-2 bottom-2 z-10 size-7"
      />
    </div>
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
