"use client";

import { usePathname } from "next/navigation";
import { isLibraryRoute, isSettingsRoute } from "./nav-items";
import { DocumentLibrary } from "../library/document-library";

/**
 * The document rail on desktop.
 *
 * It shows the same browser as the library routes, in a narrow column, so
 * folders and documents are always one glance away from the editor. On
 * the library routes themselves the full-width view takes over and this
 * rail stands down rather than showing the same list twice — Settings
 * owns the whole workspace, so it stands down there too, and Home is a
 * calm landing page with no document rail at all. The sidebar navigation
 * is never affected.
 */
export function LibraryPanel() {
  const pathname = usePathname();
  if (
    pathname === "/" ||
    isLibraryRoute(pathname) ||
    isSettingsRoute(pathname)
  ) {
    return null;
  }

  return (
    <aside
      aria-label="Document library"
      className="hidden w-72 shrink-0 flex-col border-r border-line bg-surface lg:flex xl:w-80"
    >
      <DocumentLibrary variant="panel" mode="all" />
    </aside>
  );
}
