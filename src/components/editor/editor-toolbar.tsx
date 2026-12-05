"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  Underline,
  Undo2,
} from "lucide-react";
import { cn } from "../../lib/utils";

const LINK_PANEL_WIDTH = 280;

/** Adds a scheme when the user types a bare address. */
function normalizeHref(value: string): string | null {
  const href = value.trim();
  if (!href) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(href)) return href;
  return `https://${href}`;
}

interface ToolButtonProps {
  label: string;
  onClick: () => void;
  /** Undefined leaves the control out of the toggle group (undo, redo). */
  active?: boolean;
  disabled?: boolean;
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

function ToolButton({
  label,
  onClick,
  active,
  disabled,
  ref,
  children,
}: ToolButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        "btn btn-ghost size-9 shrink-0 rounded-lg p-0 text-ink-600",
        active !== undefined && active && "bg-primary-soft text-primary-ink",
        disabled && "opacity-45",
      )}
    >
      {children}
    </button>
  );
}

function ToolGroup({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 items-center gap-0.5">{children}</div>;
}

function ToolDivider() {
  return (
    <span
      aria-hidden="true"
      className="mx-1.5 h-5 w-px shrink-0 rounded-full bg-line-strong lg:hidden xl:flex"
    />
  );
}

/** Formatting controls, presented as a swipeable rail on small screens. */
export function EditorToolbar({ editor }: { editor: Editor | null }) {
  const toolbarState = useEditorState({
    editor,
    selector: ({ editor }) =>
      editor
        ? {
            heading1: editor.isActive("heading", { level: 1 }),
            heading2: editor.isActive("heading", { level: 2 }),
            heading3: editor.isActive("heading", { level: 3 }),
            bold: editor.isActive("bold"),
            italic: editor.isActive("italic"),
            underline: editor.isActive("underline"),
            bulletList: editor.isActive("bulletList"),
            orderedList: editor.isActive("orderedList"),
            alignment:
              (editor.state.selection.$head.parent.attrs.textAlign as
                | string
                | undefined) ?? "left",
            link: editor.isActive("link"),
            linkable: !editor.state.selection.empty || editor.isActive("link"),
          }
        : null,
  });

  const linkInputId = useId();
  const linkPanelRef = useRef<HTMLDivElement>(null);
  const linkTriggerRef = useRef<HTMLButtonElement>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  /* The rail scrolls on small screens with no scrollbar, so it needs its
     own edge fade to say there is more to the right — and that fade has
     to lift once the end is reached. */
  const [railAtEnd, setRailAtEnd] = useState(true);
  const updateRail = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    setRailAtEnd(rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2);
  }, []);
  const [linkPanel, setLinkPanel] = useState<{ top: number; left: number } | null>(
    null,
  );
  const [linkValue, setLinkValue] = useState("");

  useEffect(() => {
    updateRail();
    window.addEventListener("resize", updateRail);
    return () => window.removeEventListener("resize", updateRail);
  }, [updateRail]);

  const closeLinkPanel = () => setLinkPanel(null);

  const openLinkPanel = () => {
    if (!editor) return;
    const rect = linkTriggerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const left = Math.min(
      Math.max(rect.left, 12),
      Math.max(12, window.innerWidth - LINK_PANEL_WIDTH - 12),
    );
    setLinkValue(
      (editor.getAttributes("link").href as string | undefined) ?? "",
    );
    setLinkPanel({ top: rect.bottom + 10, left });
  };

  useEffect(() => {
    if (!linkPanel) return;

    linkInputRef.current?.focus();
    linkInputRef.current?.select();

    const dismiss = () => setLinkPanel(null);
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (linkPanelRef.current?.contains(target)) return;
      if (linkTriggerRef.current?.contains(target)) return;
      dismiss();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };

    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", dismiss);
    // Capture phase so the toolbar rail is covered too.
    window.addEventListener("scroll", dismiss, true);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [linkPanel]);

  const applyLink = () => {
    if (!editor) return;
    const href = normalizeHref(linkValue);
    if (!href) return;

    const chain = editor.chain().focus();
    if (editor.isActive("link")) chain.extendMarkRange("link");
    chain.setLink({ href }).run();
    closeLinkPanel();
  };

  const removeLink = () => {
    if (!editor) return;
    const chain = editor.chain().focus();
    if (editor.isActive("link")) chain.extendMarkRange("link");
    chain.unsetLink().run();
    closeLinkPanel();
  };

  const handleLinkKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    applyLink();
  };

  return (
    <>
      <div
        ref={railRef}
        onScroll={updateRail}
        data-more={railAtEnd ? undefined : "true"}
        role="group"
        aria-label="Text formatting"
        className="no-scrollbar rail-scroll flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-3 py-2 sm:px-5 lg:flex-wrap lg:gap-2 lg:overflow-visible xl:gap-1"
      >
        <ToolGroup>
          <ToolButton
            label="Heading 1"
            active={toolbarState?.heading1}
            disabled={!toolbarState}
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 1 }).run()
            }
          >
            <Heading1 size={17} />
          </ToolButton>
          <ToolButton
            label="Heading 2"
            active={toolbarState?.heading2}
            disabled={!toolbarState}
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 2 }).run()
            }
          >
            <Heading2 size={17} />
          </ToolButton>
          <ToolButton
            label="Heading 3"
            active={toolbarState?.heading3}
            disabled={!toolbarState}
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 3 }).run()
            }
          >
            <Heading3 size={17} />
          </ToolButton>
        </ToolGroup>

        <ToolDivider />

        <ToolGroup>
          <ToolButton
            label="Bold"
            active={toolbarState?.bold}
            disabled={!toolbarState}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <Bold size={17} />
          </ToolButton>
          <ToolButton
            label="Italic"
            active={toolbarState?.italic}
            disabled={!toolbarState}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <Italic size={17} />
          </ToolButton>
          <ToolButton
            label="Underline"
            active={toolbarState?.underline}
            disabled={!toolbarState}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
          >
            <Underline size={17} />
          </ToolButton>
        </ToolGroup>

        <ToolDivider />

        <ToolGroup>
          <ToolButton
            label="Bulleted list"
            active={toolbarState?.bulletList}
            disabled={!toolbarState}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <List size={17} />
          </ToolButton>
          <ToolButton
            label="Numbered list"
            active={toolbarState?.orderedList}
            disabled={!toolbarState}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered size={17} />
          </ToolButton>
        </ToolGroup>

        <ToolDivider />

        <ToolGroup>
          <ToolButton
            label="Align left"
            active={toolbarState?.alignment === "left"}
            disabled={!toolbarState}
            onClick={() => editor?.chain().focus().setTextAlign("left").run()}
          >
            <AlignLeft size={17} />
          </ToolButton>
          <ToolButton
            label="Align center"
            active={toolbarState?.alignment === "center"}
            disabled={!toolbarState}
            onClick={() => editor?.chain().focus().setTextAlign("center").run()}
          >
            <AlignCenter size={17} />
          </ToolButton>
          <ToolButton
            label="Align right"
            active={toolbarState?.alignment === "right"}
            disabled={!toolbarState}
            onClick={() => editor?.chain().focus().setTextAlign("right").run()}
          >
            <AlignRight size={17} />
          </ToolButton>
          <ToolButton
            label="Justify"
            active={toolbarState?.alignment === "justify"}
            disabled={!toolbarState}
            onClick={() => editor?.chain().focus().setTextAlign("justify").run()}
          >
            <AlignJustify size={17} />
          </ToolButton>
        </ToolGroup>

        <ToolDivider />

        <ToolButton
          label="Add link"
          active={toolbarState?.link}
          disabled={!toolbarState?.linkable}
          onClick={openLinkPanel}
          ref={linkTriggerRef}
        >
          <Link2 size={17} />
        </ToolButton>
      </div>

      {linkPanel && (
        <div
          ref={linkPanelRef}
          role="dialog"
          aria-label="Link"
          style={{ top: linkPanel.top, left: linkPanel.left, width: LINK_PANEL_WIDTH }}
          className="animate-rise fixed z-50 rounded-2xl border border-line bg-surface p-3 shadow-lift"
        >
          <label
            htmlFor={linkInputId}
            className="text-xs font-semibold text-ink-500"
          >
            Link address
          </label>
          <input
            id={linkInputId}
            ref={linkInputRef}
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={linkValue}
            placeholder="https://example.com"
            onChange={(event) => setLinkValue(event.target.value)}
            onKeyDown={handleLinkKeyDown}
            className="input mt-1.5 text-base"
          />
          <div className="mt-2.5 flex items-center justify-end gap-2">
            {toolbarState?.link && (
              <button
                type="button"
                className="btn btn-ghost mr-auto h-8 px-2.5 text-xs text-danger-ink"
                onClick={removeLink}
              >
                Remove link
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost h-8 px-2.5 text-xs"
              onClick={closeLinkPanel}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary h-8 px-3 text-xs"
              onClick={applyLink}
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** Undo and redo, kept visible while the format rail scrolls. */
export function HistoryControls({ editor }: { editor: Editor | null }) {
  const history = useEditorState({
    editor,
    selector: ({ editor }) =>
      editor
        ? { canUndo: editor.can().undo(), canRedo: editor.can().redo() }
        : null,
  });

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <ToolButton
        label="Undo"
        disabled={!history?.canUndo}
        onClick={() => editor?.chain().focus().undo().run()}
      >
        <Undo2 size={16} />
      </ToolButton>
      <ToolButton
        label="Redo"
        disabled={!history?.canRedo}
        onClick={() => editor?.chain().focus().redo().run()}
      >
        <Redo2 size={16} />
      </ToolButton>
    </div>
  );
}
