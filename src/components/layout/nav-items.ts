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
  { id: "library", label: "Library", icon: Library, onBottomBar: true },
  { id: "search", label: "Search", icon: Search, onBottomBar: true },
  { id: "favorites", label: "Favorites", icon: Star },
  { id: "trash", label: "Trash", icon: Trash2 },
];

export const SETTINGS_ITEM: NavItem = {
  id: "settings",
  label: "Settings",
  icon: Settings,
};

/** The compact set that fits a phone's bottom bar. */
export const BOTTOM_NAV_ITEMS: NavItem[] = [
  ...NAV_ITEMS.filter((item) => item.onBottomBar),
  SETTINGS_ITEM,
];

/** The destination highlighted for the route currently on screen. */
export function activeNavId(pathname: string): string {
  if (pathname.startsWith("/quick-notes")) return "quick-notes";
  if (pathname === "/") return "home";
  return "";
}
