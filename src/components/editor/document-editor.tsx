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
import Placeholder from "@tiptap/extension-placeholder";
import TextAlign from "@tiptap/extension-text-align";
import StarterKit from "@tiptap/starter-kit";
import { cn } from "../../lib/utils";
import { readDocumentDraft, writeDocumentDraft } from "../../lib/document-draft";
import { EditorToolbar, HistoryControls } from "./editor-toolbar";

const SAVE_DELAY_MS = 700;
const LINE_SEPARATOR = "\n";

interface SaveState {
  phase: "saved" | "unsaved" | "error";
  /** Bumped on every edit so the debounced write restarts. */
  change: number;
}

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

function SaveStatus({ phase }: { phase: SaveState["phase"] }) {
  const label =
    phase === "saved" ? "Saved" : phase === "unsaved" ? "Unsaved changes" : "Couldn’t save";

  return (
    <span
      title={phase === "saved" ? "Saved on this device" : undefined}
      className="flex min-w-0 items-center gap-1.5 font-medium text-ink-600"
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          phase === "saved" && "bg-mint-400",
          phase === "unsaved" && "animate-pulse bg-butter-400",
          phase === "error" && "bg-peach-500",
        )}
      />
      <span className="truncate">{label}</span>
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
  const [saveState, setSaveState] = useState<SaveState>({ phase: "saved", change: 0 });
  const [hydrated, setHydrated] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);

  const titleRef = useRef<HTMLTextAreaElement>(null);
  const latestDraftRef = useRef<{ title: string; phase: SaveState["phase"] }>({
    title: "",
    phase: "saved",
  });

  const ready = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const extensions = useMemo(() => buildExtensions(), []);

  /* Hydration: restore the local draft as soon as the editor exists. */
  const handleEditorCreate = useCallback((editor: Editor) => {
    setEditor(editor);

    const draft = readDocumentDraft();
    if (draft) {
      setTitle(draft.title);
      if (draft.content) {
        editor.commands.setContent(draft.content, { emitUpdate: false });
      }
      setSaveState({ phase: "saved", change: 0 });
    } else {
      const written = writeDocumentDraft({
        title: "",
        content: editor.getHTML(),
        updatedAt: Date.now(),
      });
      setSaveState({ phase: written ? "saved" : "error", change: 0 });
    }

    setStats(readStats(editor));
    setHydrated(true);
  }, []);

  const handleEditorUpdate = useCallback((editor: Editor) => {
    setStats(readStats(editor));
    setSaveState((state) => ({ phase: "unsaved", change: state.change + 1 }));
  }, []);

  const markUnsaved = useCallback(() => {
    setSaveState((state) => ({ phase: "unsaved", change: state.change + 1 }));
  }, []);

  /* Debounced write, restarted by every edit. */
  useEffect(() => {
    if (!hydrated || !editor || saveState.phase !== "unsaved") return;

    const timeout = window.setTimeout(() => {
      const written = writeDocumentDraft({
        title,
        content: editor.getHTML(),
        updatedAt: Date.now(),
      });
      setSaveState((state) => ({
        phase: written ? "saved" : "error",
        change: state.change,
      }));
    }, SAVE_DELAY_MS);

    return () => window.clearTimeout(timeout);
  }, [editor, hydrated, saveState, title]);

  useEffect(() => {
    latestDraftRef.current = { title, phase: saveState.phase };
  }, [saveState.phase, title]);

  /* Flush pending changes when the tab or app goes away. */
  useEffect(() => {
    const flush = () => {
      if (!editor || latestDraftRef.current.phase !== "unsaved") return;
      writeDocumentDraft({
        title: latestDraftRef.current.title,
        content: editor.getHTML(),
        updatedAt: Date.now(),
      });
    };

    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [editor]);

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
    setTitle(element.value);
    markUnsaved();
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

  const countLabel = `${stats.words} ${stats.words === 1 ? "word" : "words"} · ${stats.characters} ${stats.characters === 1 ? "character" : "characters"}`;
  const compactCountLabel = `${stats.words} ${stats.words === 1 ? "word" : "words"} · ${stats.characters} ${stats.characters === 1 ? "char" : "chars"}`;

  return (
    <div className="relative mx-auto flex min-h-full w-full max-w-3xl flex-col pb-0 sm:px-8 sm:pb-8 lg:px-10 lg:pb-10">
      <div className="sticky top-0 z-20 border-b border-line bg-surface sm:bg-canvas">
        <div className="flex flex-col">
          <EditorToolbar editor={editor} />

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line px-3 py-1.5 text-[11px] sm:text-xs">
            <SaveStatus phase={saveState.phase} />

            <div className="flex shrink-0 items-center gap-3">
              <span className="hidden whitespace-nowrap font-medium tabular-nums text-subtle sm:inline">
                {countLabel}
              </span>
              <span className="whitespace-nowrap font-medium tabular-nums text-subtle sm:hidden">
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
