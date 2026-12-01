"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CircleAlert, Trash2, X } from "lucide-react";
import { cn } from "../../lib/utils";
import {
  NOTE_COLORS,
  type QuickNote,
  type QuickNoteColor,
} from "../../lib/quick-notes";
import { NOTE_TINTS } from "./note-tints";

interface NoteDialogProps {
  note: QuickNote;
  /** True when the last write to storage failed. */
  saveFailed: boolean;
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
  saveFailed,
  onChange,
  onClose,
  onDelete,
}: NoteDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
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
  }, [onClose]);

  const tint = NOTE_TINTS[note.color];

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-ink-900/25 p-0 sm:items-center sm:p-6"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Quick note"
        className="flex max-h-[92dvh] w-full max-w-lg animate-rise flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-xl sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3">
          <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-subtle">
            <span
              aria-hidden="true"
              className={cn("size-2.5 shrink-0 rounded-full", tint.dot)}
            />
            <span className="truncate">Quick note</span>
          </span>
          <button
            type="button"
            aria-label="Close note"
            title="Close note"
            onClick={onClose}
            className="btn btn-ghost size-8 shrink-0 rounded-lg p-0 text-ink-500"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
          <input
            ref={titleRef}
            value={note.title}
            onChange={(event) => onChange({ title: event.target.value })}
            placeholder="Title"
            aria-label="Note title"
            className="w-full rounded-lg bg-transparent p-0 text-lg font-bold tracking-tight text-ink placeholder:font-semibold placeholder:text-ink-400"
          />
          <textarea
            value={note.body}
            onChange={(event) => onChange({ body: event.target.value })}
            placeholder="Write a quick note…"
            aria-label="Note"
            className="min-h-40 flex-1 resize-none rounded-lg bg-transparent p-0 text-sm leading-6 text-ink-700 placeholder:text-ink-400"
          />
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
              onBlur={() => setConfirmDelete(false)}
              className={cn(
                "btn h-9 px-3 text-sm",
                confirmDelete
                  ? "bg-peach-100 text-peach-700"
                  : "btn-ghost text-peach-700",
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

        {saveFailed && (
          <p
            role="status"
            className="flex shrink-0 items-center gap-2 border-t border-line bg-peach-50 px-5 py-2.5 text-xs font-medium text-peach-700"
          >
            <CircleAlert size={14} className="shrink-0" />
            Couldn’t save — this device’s storage is full or blocked.
          </p>
        )}
      </div>
    </div>
  );
}
