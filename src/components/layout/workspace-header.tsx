"use client";

import { usePathname } from "next/navigation";
import { PenLine } from "lucide-react";
import { useEditorStatus } from "../../lib/editor-status";
import { isLibraryRoute, isSettingsRoute } from "./nav-items";

const PHASE_LABEL: Record<string, string> = {
  saved: "Saved on this device",
  unsaved: "Unsaved changes",
  saving: "Saving…",
  error: "Couldn’t save",
};

/**
 * Chrome above the writing canvas on desktop.
 *
 * The home dashboard describes itself, Quick Notes bring their own header,
 * the library routes are about the documents rather than one open
 * document, and Settings brings its own page heading — so this
 * document-specific bar stands down on all of them instead of describing
 * the wrong thing.
 *
 * It reports what the canvas really holds: the live heading, the live
 * save phase and the live word count, so nothing here is decorative.
 * Its inner column matches the editor's measure, which keeps the icon,
 * the heading and the paper sheet on one left edge.
 */
export function WorkspaceHeader() {
  const pathname = usePathname();
  const title = useEditorStatus((state) => state.title);
  const phase = useEditorStatus((state) => state.phase);
  const words = useEditorStatus((state) => state.words);

  if (
    pathname === "/" ||
    pathname.startsWith("/quick-notes") ||
    isLibraryRoute(pathname) ||
    isSettingsRoute(pathname)
  )
    return null;

  const heading = title.trim() || "Untitled";

  return (
    <header className="hidden h-16 shrink-0 border-b border-line bg-canvas lg:block">
      <div className="mx-auto flex h-full w-full max-w-3xl items-center justify-between gap-4 px-10">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-primary-ink shadow-xs"
          >
            <PenLine size={17} />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold tracking-tight text-ink">
              {heading}
            </h1>
            <p
              className="truncate text-xs text-muted"
              title={phase === "saved" ? "Saved on this device" : undefined}
            >
              {PHASE_LABEL[phase]}
              {phase === "saved" && words > 0
                ? ` · ${words} ${words === 1 ? "word" : "words"}`
                : ""}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
