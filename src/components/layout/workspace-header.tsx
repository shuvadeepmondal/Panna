"use client";

import { usePathname } from "next/navigation";
import { MoreHorizontal, PenLine, Share2, Star } from "lucide-react";
import { isLibraryRoute, isSettingsRoute } from "./nav-items";
import { IconButton } from "./icon-button";

/**
 * Chrome above the writing canvas on desktop.
 *
 * Quick Notes bring their own header, the library routes are about the
 * documents rather than one open document, and Settings brings its own
 * page heading — so this document-specific bar stands down on all three
 * instead of describing the wrong thing.
 */
export function WorkspaceHeader() {
  const pathname = usePathname();
  if (
    pathname.startsWith("/quick-notes") ||
    isLibraryRoute(pathname) ||
    isSettingsRoute(pathname)
  )
    return null;

  return (
    <header className="hidden h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-canvas px-6 lg:flex">
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-primary-strong shadow-xs"
        >
          <PenLine size={17} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">Untitled</p>
          <p className="truncate text-xs text-subtle">Draft</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <IconButton aria-label="Add to favorites" title="Add to favorites">
          <Star size={17} />
        </IconButton>
        <IconButton aria-label="Share document" title="Share document">
          <Share2 size={17} />
        </IconButton>
        <IconButton aria-label="More options" title="More options">
          <MoreHorizontal size={17} />
        </IconButton>
      </div>
    </header>
  );
}
