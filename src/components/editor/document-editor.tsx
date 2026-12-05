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
import { cn } from "../../lib/utils";
import {
  createAutosave,
  type Autosave,
  type AutosavePhase,
} from "../../lib/autosave";
import {
  documentDraftAdapter,
  type DocumentDraft,
} from "../../lib/document-draft";
import { useSettingsStore } from "../../lib/settings-store";
import { useEditorStatus } from "../../lib/editor-status";
import { EditorToolbar, HistoryControls } from "./editor-toolbar";

const SAVE_DELAY_MS = 700;
const LINE_SEPARATOR = "\n";

interface DocumentStats {
  words: number;
  characters: number;
}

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
 * Puts a stored draft on the canvas without treating it as a new edit.
 *
 * The replace is dispatched by hand rather than through `setContent` so the
 * restored baseline carries `addToHistory: false`: undo must only ever walk
 * back through edits made in this session, never erase restored content.
 */
function applyDraft(editor: Editor, draft: DocumentDraft): void {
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
 * The writing workspace: an editable title, a quiet paper canvas,
 * a formatting rail and a live status line.
 */
export function DocumentEditor() {
  const [title, setTitle] = useState("");
  const [stats, setStats] = useState<DocumentStats>(EMPTY_STATS);
  const [phase, setPhase] = useState<AutosavePhase>("saved");
  const [editor, setEditor] = useState<Editor | null>(null);
  const spellCheck = useSettingsStore((state) => state.editor.spellCheck);

  const titleRef = useRef<HTMLTextAreaElement>(null);
  /** Mirrors `title` so canvas updates never read a stale closure. */
  const titleValueRef = useRef("");
  const autosaveRef = useRef<Autosave<DocumentDraft> | null>(null);

  const ready = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const extensions = useMemo(() => buildExtensions(), []);

  /* The workspace header above the scroll area mirrors this canvas, so
     the live title, save phase and counts are published from here
     instead of being assumed by the chrome. */
  const publish = useEditorStatus((state) => state.publish);
  const publishedRef = useRef("");
  useEffect(() => {
    const key = [title, phase, stats.words, stats.characters].join("|");
    if (publishedRef.current === key) return;
    publishedRef.current = key;
    publish({ title, phase, words: stats.words, characters: stats.characters });
  }, [title, phase, stats, publish]);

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

  /* Hydration: one autosave per canvas, restored from local storage. */
  useEffect(() => {
    if (!editor) return;

    const autosave = createAutosave<DocumentDraft>({
      adapter: documentDraftAdapter(),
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

        if (stored) {
          applyDraft(editor, stored.payload);
          titleValueRef.current = stored.payload.title;
          setTitle(stored.payload.title);
          setStats(readStats(editor));
          setPhase(autosave.getPhase());
        } else {
          // Nothing written yet: seed the record so the first keystroke
          // has a version to write against.
          const updatedAt = Date.now();
          autosave.schedule(
            { title: "", content: editor.getHTML(), updatedAt },
            updatedAt,
          );
          void autosave.flush();
        }
      },
      () => {
        if (cancelled) return;
        setPhase("error");
      },
    );

    return () => {
      cancelled = true;
      unsubscribe();
      autosaveRef.current = null;
      void autosave.dispose();
    };
  }, [editor]);

  const handleEditorCreate = useCallback((editor: Editor) => {
    setEditor(editor);
  }, []);

  const handleEditorUpdate = useCallback(
    (editor: Editor) => {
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

  const countLabel = `${stats.words} ${stats.words === 1 ? "word" : "words"} · ${stats.characters} ${stats.characters === 1 ? "character" : "characters"}`;
  const compactCountLabel = `${stats.words} ${stats.words === 1 ? "word" : "words"} · ${stats.characters} ${stats.characters === 1 ? "char" : "chars"}`;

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
