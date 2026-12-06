import {
  House,
  Library,
  Search,
  Settings,
  Star,
  StickyNote,
  Trash2,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Destination, for items that have a real route today. */
  href?: string;
  /** Also shown in the mobile bottom navigation. */
  onBottomBar?: boolean;
}

/** Destinations in the desktop sidebar (Settings sits in its footer). */
export const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Home", icon: House, href: "/", onBottomBar: true },
  {
    id: "quick-notes",
    label: "Quick Notes",
    icon: StickyNote,
    href: "/quick-notes",
    onBottomBar: true,
  },
  {
    id: "library",
    label: "Library",
    icon: Library,
    href: "/library",
    onBottomBar: true,
  },
  { id: "search", label: "Search", icon: Search, onBottomBar: true },
  { id: "favorites", label: "Favorites", icon: Star, href: "/favorites" },
  { id: "trash", label: "Trash", icon: Trash2, href: "/trash" },
];

export const SETTINGS_ITEM: NavItem = {
  id: "settings",
  label: "Settings",
  icon: Settings,
  href: "/settings",
};

/** The compact set that fits a phone's bottom bar. */
export const BOTTOM_NAV_ITEMS: NavItem[] = [
  ...NAV_ITEMS.filter((item) => item.onBottomBar),
  SETTINGS_ITEM,
];

/**
 * The routes where the document browser takes over the workspace, so the
 * compact rail and the document header can stand down instead of doubling up.
 */
export function isLibraryRoute(pathname: string): boolean {
  return (
    pathname.startsWith("/library") ||
    pathname.startsWith("/favorites") ||
    pathname.startsWith("/trash")
  );
}

/**
 * Settings owns the whole workspace, so the document header, the library
 * rail and the floating create action stand down there instead of showing
 * chrome for a screen that has nothing to do with them.
 */
export function isSettingsRoute(pathname: string): boolean {
  return pathname.startsWith("/settings");
}

/** The destination highlighted for the route currently on screen. */
export function activeNavId(pathname: string): string {
  if (pathname.startsWith("/quick-notes")) return "quick-notes";
  // A document is opened out of the library, so that is where the
  // navigation points while the canvas has it.
  if (pathname.startsWith("/document")) return "library";
  if (pathname.startsWith("/library")) return "library";
  if (pathname.startsWith("/favorites")) return "favorites";
  if (pathname.startsWith("/trash")) return "trash";
  if (pathname.startsWith("/settings")) return "settings";
  if (pathname === "/") return "home";
  return "";
}
