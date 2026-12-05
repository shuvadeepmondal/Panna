"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert, Info, Trash2, X } from "lucide-react";
import { cn } from "../../lib/utils";
import type { AutosavePhase } from "../../lib/autosave";
import {
  NOTE_COLORS,
  type QuickNote,
  type QuickNoteColor,
} from "../../lib/quick-notes";
import { useSettingsStore } from "../../lib/settings-store";
import { ItemInfoPanel } from "../info/item-info";
import { NOTE_TINTS } from "./note-tints";

interface NoteDialogProps {
  note: QuickNote;
  /** Where the open note's write has got to. */
  phase: AutosavePhase;
  /** Asks the autosave to try a failed write again. */
  onRetry: () => void;
  onChange: (patch: Partial<Pick<QuickNote, "title" | "body" | "color">>) => void;
  onClose: () => void;
  onDelete: () => void;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The Quick Notes editor: a plain title and a plain textarea.
 *
 * Deliberately not the document editor — no rich text, no toolbar, no
 * measuring — so opening a note feels instant.
 */
export function NoteDialog({
  note,
  phase,
  onRetry,
  onChange,
  onClose,
  onDelete,
}: NoteDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const spellCheck = useSettingsStore((state) => state.editor.spellCheck);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (showInfo) setShowInfo(false);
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

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, showInfo]);

  const tint = NOTE_TINTS[note.color];

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-overlay p-0 sm:items-center sm:p-6"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Quick note"
        className="flex max-h-[92dvh] w-full max-w-lg animate-rise flex-col overflow-hidden rounded-t-3xl border border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-xl sm:rounded-2xl sm:pb-0"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3">
          <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-muted">
            <span
              aria-hidden="true"
              className={cn("size-2.5 shrink-0 rounded-full", tint.dot)}
            />
            <span className="truncate">Quick note</span>
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <NoteSaveStatus phase={phase} onRetry={onRetry} />
            <button
              type="button"
              aria-label="Note info"
              title="Note info"
              aria-pressed={showInfo}
              onClick={() => setShowInfo((value) => !value)}
              className={cn(
                "btn btn-ghost size-9 shrink-0 rounded-xl p-0",
                showInfo
                  ? "bg-surface-sunken text-ink-700"
                  : "text-ink-500",
              )}
            >
              <Info size={16} />
            </button>
            <button
              type="button"
              aria-label="Close note"
              title="Close note"
              onClick={onClose}
              className="btn btn-ghost size-9 shrink-0 rounded-xl p-0 text-ink-500"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
          {showInfo ? (
            <ItemInfoPanel
              kind="note"
              id={note.id}
              title={note.title}
              createdAt={note.createdAt}
              updatedAt={note.updatedAt}
              lastSyncedAt={note.lastSyncedAt ?? null}
              localPhase={phase}
            />
          ) : (
            <>
              <input
                ref={titleRef}
                value={note.title}
                spellCheck={spellCheck}
                onChange={(event) => onChange({ title: event.target.value })}
                placeholder="Title"
                aria-label="Note title"
                className="w-full rounded-lg bg-transparent p-0 text-lg font-bold tracking-tight text-ink placeholder:font-semibold placeholder:text-ink-400"
              />
              <textarea
                value={note.body}
                spellCheck={spellCheck}
                onChange={(event) => onChange({ body: event.target.value })}
                placeholder="Write a quick note…"
                aria-label="Note"
                className="min-h-40 flex-1 resize-none rounded-lg bg-transparent p-0 text-sm leading-6 text-ink-700 placeholder:text-ink-400"
              />
            </>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          {!showInfo && (
            <div className="flex items-center gap-2" role="group" aria-label="Note colour">
              {NOTE_COLORS.map((color: QuickNoteColor) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`${color} note`}
                  aria-pressed={note.color === color}
                  onClick={() => onChange({ color })}
                  className={cn(
                    "size-7 rounded-full border transition-transform duration-150 ease-soft",
                    NOTE_TINTS[color].swatch,
                    note.color === color
                      ? "scale-105 border-ink-900/25 ring-2 ring-ink-900/15 ring-offset-2 ring-offset-surface"
                      : "border-white/70 hover:scale-105",
                  )}
                />
              ))}
            </div>
          )}

          <div
            className={cn(
              "flex items-center gap-2",
              showInfo && "ml-auto",
            )}
          >
            <button
              type="button"
              onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
              onBlur={() => setConfirmDelete(false)}
              className={cn(
                "btn h-9 px-3 text-sm",
                confirmDelete
                  ? "bg-danger-softer text-danger-ink"
                  : "btn-ghost text-danger-ink",
              )}
            >
              <Trash2 size={16} />
              {confirmDelete ? "Sure?" : "Delete"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-primary h-9 px-4 text-sm"
            >
              <Check size={16} strokeWidth={2.5} />
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function NoteSaveStatus({
  phase,
  onRetry,
}: {
  phase: AutosavePhase;
  onRetry: () => void;
}) {
  if (phase === "error") {
    return (
      <button
        type="button"
        onClick={onRetry}
        title="Try saving again"
        className="flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[11px] font-semibold text-danger-ink transition-colors duration-150 ease-soft hover:bg-danger-softer"
      >
        <CircleAlert size={13} className="shrink-0" />
        Retry
      </button>
    );
  }

  const label =
    phase === "saving" ? "Saving…" : phase === "unsaved" ? "Unsaved" : "Saved";

  return (
    <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-muted">
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          phase === "saved" && "bg-mint-400",
          phase === "unsaved" && "animate-pulse bg-butter-400",
          phase === "saving" && "animate-pulse bg-lavender-400",
        )}
      />
      {label}
    </span>
  );
}
