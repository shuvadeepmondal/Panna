"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { DOMParser } from "@tiptap/pm/model";
import Placeholder from "@tiptap/extension-placeholder";
import TextAlign from "@tiptap/extension-text-align";
import StarterKit from "@tiptap/starter-kit";
import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { cn } from "../../lib/utils";
import {
  createAutosave,
  type Autosave,
  type AutosavePhase,
} from "../../lib/autosave";
import {
  documentContentAdapter,
  getDocument,
  type DocumentContent,
} from "../../lib/documents";
import { useLibraryStore } from "../../lib/library-store";
import { useSettingsStore } from "../../lib/settings-store";
import { useEditorStatus } from "../../lib/editor-status";
import { ErrorState } from "../shared/state-blocks";
import { EditorToolbar, HistoryControls } from "./editor-toolbar";

const SAVE_DELAY_MS = 700;
const LINE_SEPARATOR = "\n";

interface DocumentStats {
  words: number;
  characters: number;
}

/** Whether the open document was found, and what to show until it is. */
type DocumentState = "loading" | "ready" | "missing" | "error";

const EMPTY_STATS: DocumentStats = { words: 0, characters: 0 };

/** `false` while prerendering, `true` once the app runs in the browser. */
const emptySubscribe = () => () => {};

function readStats(editor: Editor): DocumentStats {
  const text = editor.getText({ blockSeparator: LINE_SEPARATOR });
  const trimmed = text.trim();

  return {
    words: trimmed === "" ? 0 : trimmed.split(/\s+/).length,
    characters: text.split(LINE_SEPARATOR).join("").length,
  };
}

/**
 * Puts a stored document on the canvas without treating it as a new edit.
 *
 * The replace is dispatched by hand rather than through `setContent` so the
 * restored baseline carries `addToHistory: false`: undo must only ever walk
 * back through edits made in this session, never erase restored content.
 */
function applyDraft(
  editor: Editor,
  draft: Pick<DocumentContent, "title" | "content">,
): void {
  if (!draft.content || draft.content === editor.getHTML()) return;

  const wrapped = `<body>${draft.content}</body>`;
  const parsed = new window.DOMParser().parseFromString(wrapped, "text/html")
    .body;
  const doc = DOMParser.fromSchema(editor.schema).parse(parsed);

  editor.view.dispatch(
    editor.state.tr
      .replaceWith(0, editor.state.doc.content.size, doc.content)
      .setMeta("preventUpdate", true)
      .setMeta("addToHistory", false),
  );
}

function SaveStatus({
  phase,
  onRetry,
}: {
  phase: AutosavePhase;
  onRetry: () => void;
}) {
  const label =
    phase === "saved"
      ? "Saved"
      : phase === "unsaved"
        ? "Unsaved changes"
        : phase === "saving"
          ? "Saving…"
          : "Couldn’t save";

  return (
    <span className="flex min-w-0 items-center gap-1.5 font-medium text-ink-600">
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          phase === "saved" && "bg-mint-400",
          phase === "unsaved" && "animate-pulse bg-butter-400",
          phase === "saving" && "animate-pulse bg-lavender-400",
          phase === "error" && "bg-danger",
        )}
      />
      <span className="truncate" title={phase === "saved" ? "Saved on this device" : undefined}>
        {label}
      </span>
      {phase === "error" && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-danger-ink transition-colors duration-150 ease-soft hover:bg-danger-softer"
        >
          Retry
        </button>
      )}
    </span>
  );
}

interface EditorCanvasProps {
  extensions: ReturnType<typeof buildExtensions>;
  onCreate: (editor: Editor) => void;
  onUpdate: (editor: Editor) => void;
}

/**
 * Owns the Tiptap instance. It is only rendered in the browser, because the
 * editor keeps unstable values (instance ids) that must not be prerendered.
 */
function EditorCanvas({ extensions, onCreate, onUpdate }: EditorCanvasProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions,
    content: "",
    editorProps: {
      attributes: {
        class: "panna-canvas",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Document body",
      },
    },
    onCreate: ({ editor }) => onCreate(editor),
    onUpdate: ({ editor }) => onUpdate(editor),
  });

  return <EditorContent editor={editor} />;
}

function buildExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: false, autolink: true, linkOnPaste: true },
    }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Placeholder.configure({
      placeholder: "Start writing…",
      showOnlyWhenEditable: true,
    }),
  ];
}

/**
 * The writing workspace for one document: an editable title, a quiet paper
 * canvas, a formatting rail and a live status line.
 *
 * The document id comes from the route, so every document has its own
 * canvas, its own autosave and its own place in the library — opening one
 * never disturbs another, and a refresh comes back to the same words.
 */
export function DocumentEditor({ documentId }: { documentId: string }) {
  const [docState, setDocState] = useState<DocumentState>("loading");
  /** Bumped by "Try again" so a failed read is attempted afresh. */
  const [attempt, setAttempt] = useState(0);
  const [title, setTitle] = useState("");
  const [stats, setStats] = useState<DocumentStats>(EMPTY_STATS);
  const [phase, setPhase] = useState<AutosavePhase>("saved");
  const [editor, setEditor] = useState<Editor | null>(null);
  const spellCheck = useSettingsStore((state) => state.editor.spellCheck);

  const titleRef = useRef<HTMLTextAreaElement>(null);
  /** Mirrors `title` so canvas updates never read a stale closure. */
  const titleValueRef = useRef("");
  /** Set the moment the user types, so a restore can never clobber it. */
  const touchedRef = useRef(false);
  /** When our own last save landed, used to spot a stale copy of the title. */
  const lastSavedAtRef = useRef(0);
  const autosaveRef = useRef<Autosave<DocumentContent> | null>(null);

  const ready = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const extensions = useMemo(() => buildExtensions(), []);

  /* The workspace header above the scroll area mirrors this canvas, so
     the live title, save phase and counts are published from here
     instead of being assumed by the chrome. */
  const publish = useEditorStatus((state) => state.publish);
  const publishedRef = useRef("");
  useEffect(() => {
    if (docState !== "ready") {
      // Nothing is open: the header must not describe a stale document.
      if (publishedRef.current === "") return;
      publishedRef.current = "";
      publish({ title: "", phase: "saved", words: 0, characters: 0 });
      return;
    }

    const key = [title, phase, stats.words, stats.characters].join("|");
    if (publishedRef.current === key) return;
    publishedRef.current = key;
    publish({ title, phase, words: stats.words, characters: stats.characters });
  }, [title, phase, stats, publish, docState]);

  /* The header must never describe a document that has closed. */
  useEffect(() => () => useEditorStatus.getState().clear(), []);

  /* The spell-check preference reaches the live canvas and the title
     box; Tiptap's attributes are fixed at creation, so the DOM node
     itself is updated when the toggle moves. */
  useEffect(() => {
    const view = editor?.view;
    if (view) view.dom.setAttribute("spellcheck", String(spellCheck));
  }, [editor, spellCheck]);

  useEffect(() => {
    titleValueRef.current = title;
  }, [title]);

  const scheduleSave = useCallback((nextTitle: string, target: Editor | null) => {
    const autosave = autosaveRef.current;
    if (!autosave || !target) return;

    const updatedAt = Date.now();
    autosave.schedule(
      { title: nextTitle, content: target.getHTML(), updatedAt },
      updatedAt,
    );
  }, []);

  /* One read decides whether this document exists, before the canvas is
     ever shown: a stale link gets a friendly answer instead of an empty
     page that would quietly save over nothing. */
  useEffect(() => {
    let cancelled = false;

    getDocument(documentId).then(
      (record) => {
        if (cancelled) return;
        setDocState(record ? "ready" : "missing");
      },
      () => {
        if (!cancelled) setDocState("error");
      },
    );

    return () => {
      cancelled = true;
    };
  }, [documentId, attempt]);

  /* Hydration: one autosave per document, restored from local storage. */
  useEffect(() => {
    if (!editor || docState !== "ready") return;

    const autosave = createAutosave<DocumentContent>({
      adapter: documentContentAdapter(documentId, (saved) => {
        lastSavedAtRef.current = saved.updatedAt;
        // The library rail sits beside this canvas; fold the save into
        // it straight away so the list never shows a stale heading.
        useLibraryStore.getState().patchDocument(documentId, {
          title: saved.title,
          content: saved.content,
          updatedAt: saved.updatedAt,
        });
      }),
      delayMs: SAVE_DELAY_MS,
      onConflict: (stored) => {
        applyDraft(editor, stored.payload);
        titleValueRef.current = stored.payload.title;
        setTitle(stored.payload.title);
        setStats(readStats(editor));
      },
    });

    autosaveRef.current = autosave;
    const unsubscribe = autosave.subscribe(setPhase);
    setPhase(autosave.getPhase());

    let cancelled = false;

    autosave.restore().then(
      (stored) => {
        if (cancelled) return;

        if (!stored) {
          // Purged between the check and this read.
          setDocState("missing");
          return;
        }

        // A keystroke that arrived first wins: restored words must never
        // overwrite what is already being written.
        if (!touchedRef.current) {
          applyDraft(editor, stored.payload);
          titleValueRef.current = stored.payload.title;
          setTitle(stored.payload.title);
          setStats(readStats(editor));
        }
        setPhase(autosave.getPhase());
      },
      () => {
        if (cancelled) return;
        setDocState("error");
      },
    );

    return () => {
      cancelled = true;
      unsubscribe();
      autosaveRef.current = null;
      void autosave.dispose();
    };
  }, [editor, documentId, docState, attempt]);

  /* A rename made in the library sheet lands in the store; once this
     canvas' own save is at rest it follows the store, so the two titles
     can never drift apart or fight each other. */
  const storedDocument = useLibraryStore(
    (state) =>
      state.documents.find((document) => document.id === documentId) ?? null,
  );

  useEffect(() => {
    if (docState !== "ready" || phase !== "saved" || !storedDocument) return;
    // The store is holding a copy older than our own last write.
    if (storedDocument.updatedAt < lastSavedAtRef.current) return;
    if (titleValueRef.current === storedDocument.title) return;
    titleValueRef.current = storedDocument.title;
    setTitle(storedDocument.title);
  }, [docState, phase, storedDocument]);

  const handleEditorCreate = useCallback((editor: Editor) => {
    setEditor(editor);
  }, []);

  const handleEditorUpdate = useCallback(
    (editor: Editor) => {
      touchedRef.current = true;
      setStats(readStats(editor));
      scheduleSave(titleValueRef.current, editor);
    },
    [scheduleSave],
  );

  /* Flush pending changes when the tab or app goes away. */
  useEffect(() => {
    const flush = () => {
      void autosaveRef.current?.flush();
    };

    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, []);

  /* Grow the title box with its text (also covers restored drafts). */
  useEffect(() => {
    const element = titleRef.current;
    if (!element) return;
    element.style.height = "0px";
    element.style.height = `${element.scrollHeight}px`;
  }, [title]);

  const handleTitleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const element = event.currentTarget;
    element.style.height = "0px";
    element.style.height = `${element.scrollHeight}px`;
    const value = element.value;
    touchedRef.current = true;
    titleValueRef.current = value;
    setTitle(value);
    scheduleSave(value, editor);
  };

  const handleTitleKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) {
      return;
    }
    event.preventDefault();
    editor?.commands.focus("end");
  };

  const handleCanvasClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    editor?.commands.focus("end");
  };

  const handleRetry = useCallback(() => {
    autosaveRef.current?.retry();
  }, []);

  /** Reads the document again after a failed load. */
  const handleReload = useCallback(() => {
    setDocState("loading");
    setAttempt((value) => value + 1);
  }, []);

  const countLabel = `${stats.words} ${stats.words === 1 ? "word" : "words"} · ${stats.characters} ${stats.characters === 1 ? "character" : "characters"}`;
  const compactCountLabel = `${stats.words} ${stats.words === 1 ? "word" : "words"} · ${stats.characters} ${stats.characters === 1 ? "char" : "chars"}`;

  /* Everything above runs whatever the document does; only the canvas
     itself waits for the record to turn up. */
  if (docState !== "ready") {
    return (
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center gap-5 px-6 pb-16 text-center sm:px-8">
        {docState === "loading" && <DocumentSkeleton />}
        {docState === "missing" && (
          <>
            <span
              aria-hidden="true"
              className="grid size-12 place-items-center rounded-2xl bg-surface-sunken text-ink-400"
            >
              <FileQuestion size={22} />
            </span>
            <div className="flex flex-col gap-2">
              <h1 className="text-base font-semibold tracking-tight text-ink sm:text-lg">
                This document isn’t here
              </h1>
              <p className="mx-auto max-w-sm text-sm leading-6 text-muted">
                It may have been deleted from this device. Everything else in
                your library is untouched.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link href="/library" className="btn btn-primary">
                Open Library
              </Link>
              <Link href="/" className="btn btn-soft">
                Back home
              </Link>
            </div>
          </>
        )}
        {docState === "error" && (
          <ErrorState
            title="We couldn’t open this document"
            description="Panna had trouble reading it from this device. Nothing was lost — give it another try."
            onRetry={handleReload}
          />
        )}
      </div>
    );
  }

  return (
    <div className="relative mx-auto flex min-h-full w-full max-w-3xl flex-col pb-0 sm:px-8 sm:pb-8 lg:px-10 lg:pb-10">
      <div className="sticky top-0 z-20 border-b border-line bg-surface sm:bg-canvas">
        <div className="flex flex-col">
          <EditorToolbar editor={editor} />

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line px-3 py-1.5 text-[11px] sm:text-xs">
            <SaveStatus phase={phase} onRetry={handleRetry} />

            <div className="flex shrink-0 items-center gap-3">
              <span className="hidden whitespace-nowrap font-medium tabular-nums text-muted sm:inline">
                {countLabel}
              </span>
              <span className="whitespace-nowrap font-medium tabular-nums text-muted sm:hidden">
                {compactCountLabel}
              </span>
              <HistoryControls editor={editor} />
            </div>
          </div>
        </div>
      </div>

      <article className="flex flex-1 flex-col p-6 sm:mt-8 sm:rounded-2xl sm:border sm:border-line sm:bg-surface sm:p-10 sm:shadow-soft lg:p-12">
        <label htmlFor="panna-title" className="sr-only">
          Document title
        </label>
        <textarea
          id="panna-title"
          ref={titleRef}
          rows={1}
          value={title}
          spellCheck={spellCheck}
          onChange={handleTitleChange}
          onKeyDown={handleTitleKeyDown}
          placeholder="Untitled"
          className="w-full resize-none overflow-hidden rounded-lg border-0 bg-transparent p-0 text-[26px] leading-tight font-extrabold tracking-[-0.02em] text-ink placeholder:text-ink-400 sm:text-[34px]"
        />

        <div className="mt-5 flex-1" onClick={handleCanvasClick}>
          {ready ? (
            <EditorCanvas
              extensions={extensions}
              onCreate={handleEditorCreate}
              onUpdate={handleEditorUpdate}
            />
          ) : (
            <p className="panna-canvas text-ink-400" aria-hidden="true">
              Start writing…
            </p>
          )}
        </div>
      </article>
    </div>
  );
}

/** The paper sheet, drawn quiet, while the document is being found. */
function DocumentSkeleton() {
  return (
    <div
      role="status"
      aria-label="Opening document"
      aria-busy="true"
      className="w-full max-w-2xl"
    >
      <div className="card animate-pulse space-y-4 p-8 text-left sm:p-10">
        <span className="block h-8 w-2/3 rounded-full bg-surface-sunken" />
        <span className="block h-3 w-full rounded-full bg-surface-sunken" />
        <span className="block h-3 w-5/6 rounded-full bg-surface-sunken" />
        <span className="block h-3 w-3/5 rounded-full bg-surface-sunken" />
      </div>
    </div>
  );
}
