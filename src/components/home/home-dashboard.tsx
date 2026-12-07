"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { format, formatDistanceToNow } from "date-fns";
import {
  ArrowRight,
  ChevronDown,
  CircleHelp,
  FilePlus2,
  FileText,
  HardDrive,
  Library,
  PenLine,
  Pin,
  Star,
  StickyNote,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { adoptOrphanDraft } from "../../lib/document-draft";
import {
  sortDocuments,
  type Folder,
  type LibraryDocument,
} from "../../lib/documents";
import { useLibraryStore } from "../../lib/library-store";
import { armOpenTarget } from "../../lib/open-target";
import {
  armQuickNoteCreate,
  loadQuickNotes,
  sortQuickNotes,
  type QuickNote,
} from "../../lib/quick-notes";
import { useSettingsStore } from "../../lib/settings-store";
import { HOME_FAQ } from "../../lib/seo";
import { cn } from "../../lib/utils";
import { EmptyState, ErrorState } from "../shared/state-blocks";
import { NOTE_TINTS } from "../notes/note-tints";

/** What the greeting says, decided once the app is running in a browser. */
interface Greeting {
  salutation: string;
  dateLabel: string;
}

function describeNow(): Greeting {
  const hour = new Date().getHours();
  const salutation =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return {
    salutation,
    dateLabel: format(new Date(), "EEEE, d MMMM yyyy"),
  };
}

/** Read once per session, so the snapshot reference stays stable. */
let clientGreeting: Greeting | null = null;
function readGreeting(): Greeting {
  if (!clientGreeting) clientGreeting = describeNow();
  return clientGreeting;
}

/**
 * Keeps the greeting honest without re-rendering for nothing: the clock
 * is re-read every few seconds, and the page only updates when the
 * salutation or the date actually rolls over.
 */
const GREETING_TICK_MS = 15_000;
function subscribeGreeting(onChange: () => void): () => void {
  const timer = setInterval(() => {
    const next = describeNow();
    if (
      next.salutation !== (clientGreeting?.salutation ?? null) ||
      next.dateLabel !== (clientGreeting?.dateLabel ?? null)
    ) {
      clientGreeting = next;
      onChange();
    }
  }, GREETING_TICK_MS);

  return () => clearInterval(timer);
}

const SECTION_ROW_GRID = "grid gap-2.5 md:grid-cols-2";

/**
 * Home: the front page of the notebook.
 *
 * Not a canvas — a calm place to land. It says hello, offers the two
 * things people come here to do, and gathers whatever was written
 * recently so picking up where you left off is one tap away. Everything
 * on it is read straight from this device.
 */
export function HomeDashboard() {
  const router = useRouter();
  const status = useLibraryStore((state) => state.status);
  const folders = useLibraryStore((state) => state.folders);
  const documents = useLibraryStore((state) => state.documents);
  const load = useLibraryStore((state) => state.load);
  const createDocument = useLibraryStore((state) => state.createDocument);
  const name = useSettingsStore((state) => state.name);

  const greeting = useSyncExternalStore(
    subscribeGreeting,
    readGreeting,
    () => null,
  );

  /** "Good morning, Sumon" — or just the salutation when no name is set. */
  const salutation = greeting
    ? name.trim()
      ? `${greeting.salutation}, ${name.trim()}`
      : greeting.salutation
    : null;

  const [notes, setNotes] = useState<QuickNote[] | null>(null);
  const [notesFailed, setNotesFailed] = useState(false);
  const [notesAttempt, setNotesAttempt] = useState(0);

  /* The first visit adopts any writing stranded in the old shared draft
     into a real document, then reads the library — so nothing written
     before this screen existed goes missing. */
  useEffect(() => {
    if (status !== "idle") return;

    void (async () => {
      try {
        await adoptOrphanDraft();
      } catch {
        /* Nothing to adopt, or storage said no: the library still loads. */
      }
      await load();
    })();
  }, [status, load]);

  useEffect(() => {
    let cancelled = false;

    void loadQuickNotes().then(
      (stored) => {
        if (cancelled) return;
        setNotes(sortQuickNotes(stored));
      },
      () => {
        if (!cancelled) setNotesFailed(true);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [notesAttempt]);

  const retryNotes = useCallback(() => {
    setNotesFailed(false);
    setNotesAttempt((value) => value + 1);
  }, []);

  const liveDocuments = useMemo(
    () => documents.filter((document) => document.deletedAt === null),
    [documents],
  );

  const pinnedAndFavorites = useMemo(
    () =>
      sortDocuments(
        liveDocuments.filter(
          (document) => document.pinned || document.favorite,
        ),
      ).slice(0, 6),
    [liveDocuments],
  );

  const recentDocuments = useMemo(
    () =>
      [...liveDocuments]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 6),
    [liveDocuments],
  );

  const latestNote = useMemo(() => (notes ?? [])[0] ?? null, [notes]);

  const handleNewDocument = useCallback(async () => {
    const id = await createDocument(null);
    if (id) void router.push(`/document/${id}`);
  }, [createDocument, router]);

  const handleNewNote = useCallback(() => {
    armQuickNoteCreate();
    window.dispatchEvent(new CustomEvent("panna:create-note"));
    void router.push("/quick-notes");
  }, [router]);

  const openDocument = useCallback(
    (id: string) => void router.push(`/document/${id}`),
    [router],
  );

  const openNote = useCallback(
    (id: string) => {
      armOpenTarget({ kind: "note", id, route: "/quick-notes", folderId: null });
      void router.push("/quick-notes");
    },
    [router],
  );

  const loading =
    status === "idle" || status === "loading" || notes === null;
  const isEmpty =
    !loading &&
    status === "ready" &&
    liveDocuments.length === 0 &&
    latestNote === null;

  const libraryLink = (
    <Link
      href="/library"
      className="group inline-flex items-center gap-1 rounded-md text-xs font-semibold text-primary-strong transition-colors hover:text-primary-ink"
    >
      Open Library
      <ArrowRight
        size={13}
        aria-hidden="true"
        className="transition-transform duration-200 ease-soft group-hover:translate-x-0.5"
      />
    </Link>
  );

  const notesLink = (
    <Link
      href="/quick-notes"
      className="group inline-flex items-center gap-1 rounded-md text-xs font-semibold text-primary-strong transition-colors hover:text-primary-ink"
    >
      Open Quick Notes
      <ArrowRight
        size={13}
        aria-hidden="true"
        className="transition-transform duration-200 ease-soft group-hover:translate-x-0.5"
      />
    </Link>
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-7 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="flex flex-col gap-1.5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-strong">
          {greeting?.dateLabel ?? "\u00a0"}
        </p>
        <h1 className="text-[26px] leading-tight font-extrabold tracking-[-0.02em] text-ink sm:text-[32px]">
          {salutation ?? "Welcome to Panna"}
        </h1>
        <p className="max-w-xl text-sm leading-6 text-muted">
          Your notebook, right where you left it. Everything you write stays
          on this device.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <ActionCard
          icon={FilePlus2}
          iconTint="bg-primary-soft text-primary-ink"
          title="New document"
          description="A fresh page for longer writing."
          onClick={() => void handleNewDocument()}
        />
        <ActionCard
          icon={StickyNote}
          iconTint="bg-butter-100 text-butter-500"
          title="New quick note"
          description="Catch a thought before it wanders off."
          onClick={handleNewNote}
        />
      </div>

      {status === "error" && (
        <ErrorState
          title="We couldn’t open your library"
          description="Panna had trouble reading your documents from this device. Your work is untouched — give it another try."
          onRetry={() => void load()}
        />
      )}

      {loading && status !== "error" && <DashboardSkeletons />}

      {isEmpty && (
        <EmptyState
          visual={<WelcomeDoodle />}
          title="Your notebook is ready"
          description="Write your first document or jot down a quick note — it will be waiting here whenever you come back."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void handleNewDocument()}
              >
                <FilePlus2 size={17} strokeWidth={2.5} />
                New document
              </button>
              <button
                type="button"
                className="btn btn-soft"
                onClick={handleNewNote}
              >
                <StickyNote size={17} />
                New quick note
              </button>
            </div>
          }
        />
      )}

      {!loading && status === "ready" && !isEmpty && (
        <>
          {pinnedAndFavorites.length > 0 && (
            <Section title="Pinned & favorites" action={libraryLink}>
              <ul className={SECTION_ROW_GRID}>
                {pinnedAndFavorites.map((document) => (
                  <HomeDocumentRow
                    key={document.id}
                    document={document}
                    folders={folders}
                    onOpen={() => openDocument(document.id)}
                  />
                ))}
              </ul>
            </Section>
          )}

          <Section title="Document History" action={libraryLink}>
            {recentDocuments.length > 0 ? (
              <ul className={SECTION_ROW_GRID}>
                {recentDocuments.map((document) => (
                  <HomeDocumentRow
                    key={document.id}
                    document={document}
                    folders={folders}
                    onOpen={() => openDocument(document.id)}
                  />
                ))}
              </ul>
            ) : (
              <InlineEmpty
                description="Documents you write will gather here, newest first."
                actionLabel="New document"
                onAction={() => void handleNewDocument()}
              />
            )}
          </Section>

          <Section title="Latest Quick Note" action={notesLink}>
            {notesFailed ? (
              <InlineEmpty
                description="Your note couldn’t be read just now. Nothing was lost — try again."
                actionLabel="Try again"
                onAction={retryNotes}
              />
            ) : latestNote ? (
              <ul className="max-w-md">
                <StickyLatestNote
                  note={latestNote}
                  onOpen={() => openNote(latestNote.id)}
                />
              </ul>
            ) : (
              <InlineEmpty
                description="Small thoughts, reminders and doodles will live here."
                actionLabel="New quick note"
                onAction={handleNewNote}
              />
            )}
          </Section>
        </>
      )}

      <Link
        href="/library"
        className="card card-hover group flex items-center gap-3.5 p-4"
      >
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-lavender-100 text-lavender-500"
        >
          <Library size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">
            Open your Library
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted">
            Every document, folder and favorite — plus the trash.
          </span>
        </span>
        <ArrowRight
          size={17}
          aria-hidden="true"
          className="shrink-0 text-ink-300 transition-transform duration-200 ease-soft group-hover:translate-x-1 group-hover:text-primary-strong"
        />
      </Link>

      <AboutPanna />
    </div>
  );
}

interface Feature {
  icon: LucideIcon;
  tint: string;
  title: string;
  description: string;
}

/** What Panna does, in the words a first-time reader needs. */
const FEATURES: Feature[] = [
  {
    icon: WifiOff,
    tint: "bg-mint-100 text-mint-500",
    title: "Works online and offline",
    description:
      "Draft documents and quick notes in the browser or as an installed app. Panna caches itself so it opens without a connection, and every change autosaves as you write.",
  },
  {
    icon: HardDrive,
    tint: "bg-lavender-100 text-lavender-500",
    title: "Local-first and private",
    description:
      "Your documents and notes live in this browser's storage on this device. No account, no tracking, no cloud copy of your writing.",
  },
  {
    icon: PenLine,
    tint: "bg-butter-100 text-butter-500",
    title: "Made for everyday writing",
    description:
      "Documents with folders, favourites, pinning and search, plus fast plain-text quick notes for anything short — one notebook for both.",
  },
];

/**
 * The quiet colophon of the front page, in the two grammars the app
 * already speaks: About is a home section (heading + prose + card grid,
 * separated by the page's own gap rhythm — no extra rules), and the FAQ
 * is a settings-style card with the sunken header bar and hairline rows.
 * Both stay in the DOM, never behind a loading state, so readers and
 * search engines meet the same words.
 */
function AboutPanna() {
  /* One question open at a time; the first answers itself on arrival. */
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <>
      <section aria-label="About Panna" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-sm font-semibold tracking-tight text-ink sm:text-[15px]">
            About Panna
          </h2>
          <p className="max-w-2xl text-sm leading-6 text-muted">
            Panna is a personal writing workspace — a friendly online notes app
            and document editor for students, writers and everyday thinkers.
            Write on a calm, distraction-free canvas, keep everything in a
            library with folders, and carry on without a connection; Panna is
            local-first, so your writing is saved on this device itself.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="card card-hover flex items-start gap-3.5 p-4"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-xl",
                  feature.tint,
                )}
              >
                <feature.icon size={18} strokeWidth={2.25} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-ink">
                  {feature.title}
                </h3>
                <p className="mt-0.5 text-xs leading-5 text-muted">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section
        aria-label="Questions about Panna"
        className="card overflow-hidden"
      >
        <header className="flex items-start gap-3 border-b border-line bg-surface-sunken/60 px-4 py-3.5 sm:px-5">
          <span
            aria-hidden="true"
            className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-primary-ink shadow-xs"
          >
            <CircleHelp size={16} strokeWidth={2.25} />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold tracking-tight text-ink">
              Questions about Panna
            </h2>
            <p className="mt-0.5 text-xs leading-5 text-muted">
              Quick answers about writing, storage and going offline.
            </p>
          </div>
        </header>

        <div>
          {HOME_FAQ.map((entry, index) => {
            const open = openIndex === index;
            return (
              <div
                key={entry.question}
                className="border-t border-line first:border-t-0"
              >
                <h3>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`faq-answer-${index}`}
                    onClick={() => setOpenIndex(open ? null : index)}
                    className={cn(
                      "flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors duration-150 ease-soft sm:px-5",
                      open ? "bg-surface-sunken" : "hover:bg-surface-sunken",
                    )}
                  >
                    <span className="text-sm font-semibold text-ink">
                      {entry.question}
                    </span>
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className={cn(
                        "shrink-0 text-ink-400 transition-transform duration-300 ease-soft",
                        open && "rotate-180 text-primary-strong",
                      )}
                    />
                  </button>
                </h3>
                <div
                  id={`faq-answer-${index}`}
                  className={cn(
                    "grid transition-[grid-template-rows] duration-300 ease-soft motion-reduce:transition-none",
                    open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="max-w-2xl px-4 pb-4 text-sm leading-6 text-muted sm:px-5">
                      {entry.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

interface ActionCardProps {
  icon: typeof FilePlus2;
  iconTint: string;
  title: string;
  description: string;
  onClick: () => void;
}
function ActionCard({
  icon: Icon,
  iconTint,
  title,
  description,
  onClick,
}: ActionCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="card card-hover group flex items-center gap-3.5 p-4 text-left"
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-xl",
          iconTint,
        )}
      >
        <Icon size={18} strokeWidth={2.25} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block truncate text-xs text-muted">
          {description}
        </span>
      </span>
      <ArrowRight
        size={16}
        aria-hidden="true"
        className="shrink-0 text-ink-300 transition-transform duration-200 ease-soft group-hover:translate-x-1 group-hover:text-primary-strong"
      />
    </button>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-tight text-ink sm:text-[15px]">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function HomeDocumentRow({
  document,
  folders,
  onOpen,
}: {
  document: LibraryDocument;
  folders: Folder[];
  onOpen: () => void;
}) {
  const folder = folders.find((item) => item.id === document.folderId) ?? null;
  const tint = folder
    ? FOLDER_TINTS[folder.color]
    : "bg-cream-200 text-ink-500";
  const title = document.title.trim() || "Untitled";
  const meta = folder
    ? `${folder.name} · ${activity(document)}`
    : activity(document);

  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open document ${title}`}
        className="card card-hover group flex w-full items-center gap-3 p-3 text-left"
      >
        <span
          aria-hidden="true"
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-lg",
            tint,
          )}
        >
          <FileText size={16} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="min-w-0 truncate text-sm font-semibold text-ink">
              {title}
            </span>
            {document.pinned && (
              <Pin
                aria-hidden="true"
                size={12}
                className="shrink-0 text-primary-strong"
              />
            )}
            {document.favorite && (
              <Star
                aria-hidden="true"
                size={12}
                className="shrink-0 fill-butter-300 text-butter-400"
              />
            )}
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted">
            {meta}
          </span>
        </span>
        <ArrowRight
          size={15}
          aria-hidden="true"
          className="shrink-0 text-ink-300 transition-transform duration-200 ease-soft group-hover:translate-x-0.5 group-hover:text-primary-strong"
        />
      </button>
    </li>
  );
}

/** "created just now" for a fresh page, "edited 3 days ago" after that. */
function activity(document: LibraryDocument): string {
  const relative = edited(document.updatedAt);
  return document.createdAt === document.updatedAt
    ? `created ${relative}`
    : `edited ${relative}`;
}

function StickyLatestNote({
  note,
  onOpen,
}: {
  note: QuickNote;
  onOpen: () => void;
}) {
  const tint = NOTE_TINTS[note.color];
  const title = note.title.trim() || "Untitled note";
  const preview = note.body.trim();

  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open note ${title}`}
        className={cn(
          "card group relative flex w-full origin-center flex-col gap-2.5 overflow-hidden px-5 pt-6 pb-4 text-left",
          "rotate-[-0.4deg] transition-transform duration-200 ease-soft hover:rotate-0 hover:-translate-y-0.5",
          tint.card,
        )}
      >
        {/* A strip of tape holding the note to the page. */}
        <span
          aria-hidden="true"
          className="absolute -top-2.5 left-7 h-6 w-24 -rotate-3 rounded-[3px] border border-white/70 bg-white/55 shadow-xs sm:left-10"
        />

        <span className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={cn("size-2.5 shrink-0 rounded-full", tint.dot)}
            />
            <span className="text-[11px] font-semibold tracking-wide text-muted">
              Quick note
            </span>
          </span>
          <span className="shrink-0 text-[11px] font-medium text-muted">
            {edited(note.updatedAt)}
          </span>
        </span>

        <span className="line-clamp-1 text-base leading-6 font-semibold text-ink">
          {title}
        </span>
        <span
          className={cn(
            "line-clamp-4 min-h-[4.5rem] text-sm leading-6",
            preview ? "text-ink-600" : "text-ink-400",
          )}
        >
          {preview || "Empty note"}
        </span>

        <span className="mt-auto flex items-center gap-1 pt-1 text-xs font-semibold text-primary-strong">
          Open note
          <ArrowRight
            size={13}
            aria-hidden="true"
            className="transition-transform duration-200 ease-soft group-hover:translate-x-0.5"
          />
        </span>
      </button>
    </li>
  );
}

function InlineEmpty({
  description,
  actionLabel,
  onAction,
}: {
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="card flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="min-w-0 text-sm leading-6 text-muted">{description}</p>
      <button
        type="button"
        className="btn btn-soft shrink-0"
        onClick={onAction}
      >
        {actionLabel}
      </button>
    </div>
  );
}

function DashboardSkeletons() {
  return (
    <div
      role="status"
      aria-label="Loading your notebook"
      aria-busy="true"
      className="flex flex-col gap-7"
    >
      <div className="grid gap-2.5 md:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => (
          <div key={index} className="card flex animate-pulse items-center gap-3 p-3">
            <span className="size-9 shrink-0 rounded-lg bg-surface-sunken" />
            <span className="min-w-0 flex-1 space-y-2">
              <span className="block h-3.5 w-1/2 rounded-full bg-surface-sunken" />
              <span className="block h-3 w-1/3 rounded-full bg-surface-sunken" />
            </span>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2.5">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="card flex animate-pulse items-center gap-3 p-3">
            <span className="size-9 shrink-0 rounded-lg bg-surface-sunken" />
            <span className="min-w-0 flex-1 space-y-2">
              <span className="block h-3.5 w-1/3 rounded-full bg-surface-sunken" />
              <span className="block h-3 w-1/4 rounded-full bg-surface-sunken" />
            </span>
          </div>
        ))}
      </div>
      <div className="card h-44 max-w-md animate-pulse p-5">
        <span className="block h-3 w-20 rounded-full bg-surface-sunken" />
        <span className="mt-4 block h-4 w-1/2 rounded-full bg-surface-sunken" />
        <span className="mt-3 block h-3 w-5/6 rounded-full bg-surface-sunken" />
        <span className="mt-2 block h-3 w-2/3 rounded-full bg-surface-sunken" />
      </div>
    </div>
  );
}

/** A small stationery doodle: a page, a pencil and a couple of sparkles. */
function WelcomeDoodle() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 168 124"
      className="h-28 w-40 sm:h-32 sm:w-44"
      fill="none"
    >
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
      <rect
        x="44"
        y="30"
        width="76"
        height="76"
        rx="12"
        className="fill-peach-50 stroke-peach-300"
        strokeWidth="2"
      />
      <path
        d="M58 54h48M58 70h38M58 86h26"
        className="stroke-ink-300"
        strokeWidth="3"
        strokeLinecap="round"
      />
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

const FOLDER_TINTS: Record<Folder["color"], string> = {
  peach: "bg-peach-100 text-peach-700",
  lavender: "bg-lavender-100 text-lavender-500",
  mint: "bg-mint-100 text-mint-500",
  butter: "bg-butter-100 text-butter-500",
};

/** "3 days ago", falling back quietly if a date ever misbehaves. */
function edited(timestamp: number): string {
  try {
    return formatDistanceToNow(timestamp, { addSuffix: true });
  } catch {
    return "just now";
  }
}
