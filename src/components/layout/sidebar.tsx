"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import { armQuickNoteCreate } from "../../lib/quick-notes";
import { useSearchStore } from "../../lib/search-store";
import { cn } from "../../lib/utils";
import { useNavCounts } from "./nav-counts";
import {
  NAV_ITEMS,
  SETTINGS_ITEM,
  activeNavId,
  type NavItem,
} from "./nav-items";

const SIDEBAR_WIDTH = { expanded: "w-64", collapsed: "w-16" };

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const showLabels = !collapsed;
  const router = useRouter();
  const activeId = activeNavId(usePathname());
  const openSearch = useSearchStore((state) => state.openSearch);
  const counts = useNavCounts();

  /** Hands the request to Quick Notes, wherever the user is starting from. */
  const handleNewNote = () => {
    armQuickNoteCreate();
    window.dispatchEvent(new CustomEvent("panna:create-note"));
    void router.push("/quick-notes");
  };

  const renderNavItem = (item: NavItem) => {
    const active = item.id === activeId;
    const count =
      item.id === "favorites"
        ? counts.favorites
        : item.id === "trash"
          ? counts.trash
          : null;
    const showCount = count !== null && count > 0;
    const label = showLabels
      ? undefined
      : count
        ? `${item.label}, ${count}`
        : item.label;
    const className = cn(
      "relative flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
      active
        ? "bg-primary-soft text-primary-ink"
        : "text-ink-700 hover:bg-surface hover:text-ink-900",
      !showLabels && "justify-center px-0",
    );
    const content = (
      <>
        <item.icon
          size={18}
          strokeWidth={active ? 2.25 : 2}
          className="shrink-0"
        />
        {showLabels && <span className="truncate">{item.label}</span>}
        {showCount && showLabels && (
          <span
            className={cn(
              "ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[11px] leading-none font-semibold tabular-nums",
              active
                ? "bg-white/70 text-primary-ink"
                : "bg-surface-sunken text-ink-600",
            )}
          >
            {count}
          </span>
        )}
        {showCount && !showLabels && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-primary-strong"
          />
        )}
      </>
    );

    return (
      <li key={item.id}>
        {item.href ? (
          <Link
            href={item.href}
            aria-current={active ? "page" : undefined}
            aria-label={label}
            title={label}
            className={className}
          >
            {content}
          </Link>
        ) : (
          <button
            type="button"
            aria-current={active ? "page" : undefined}
            aria-label={label}
            title={label}
            onClick={item.id === "search" ? openSearch : undefined}
            className={className}
          >
            {content}
          </button>
        )}
      </li>
    );
  };

  return (
    <aside
      id="panna-sidebar"
      aria-label="Navigation"
      className={cn(
        "hidden shrink-0 flex-col border-r border-line bg-surface-sunken transition-[width] duration-300 ease-soft lg:flex",
        collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded,
      )}
    >
      <div
        className={cn(
          "flex h-16 shrink-0 items-center",
          collapsed ? "justify-center px-3" : "gap-2.5 px-4",
        )}
      >
        <Image
          src="/panna.png"
          alt="Panna"
          width={32}
          height={32}
          className="size-8 shrink-0"
        />
        {showLabels && (
          <span className="truncate text-[17px] font-semibold tracking-tight text-ink">
            Panna
          </span>
        )}
      </div>

      <div
        className={cn("shrink-0 pt-1 pb-3", collapsed ? "px-2" : "px-3")}
      >
        <button
          type="button"
          aria-label="New note"
          title={showLabels ? undefined : "New note"}
          onClick={handleNewNote}
          className={cn("btn btn-primary w-full", !showLabels && "px-0")}
        >
          <Plus size={18} strokeWidth={2.5} className="shrink-0" />
          {showLabels && <span>New note</span>}
        </button>
      </div>

      <nav
        aria-label="Main"
        className="min-h-0 flex-1 overflow-y-auto px-3 pb-2"
      >
        <ul className="flex flex-col gap-1">{NAV_ITEMS.map(renderNavItem)}</ul>
      </nav>

      <div className="shrink-0 space-y-1 border-t border-line px-3 py-3">
        <ul className="flex flex-col gap-1">{renderNavItem(SETTINGS_ITEM)}</ul>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-expanded={!collapsed}
          aria-controls="panna-sidebar"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={cn(
            "flex h-9 w-full items-center gap-3 rounded-xl px-3 text-xs font-medium text-ink-500 transition-colors hover:bg-surface hover:text-ink-700",
            !showLabels && "justify-center px-0",
          )}
        >
          {collapsed ? (
            <PanelLeftOpen size={18} className="shrink-0" />
          ) : (
            <>
              <PanelLeftClose size={18} className="shrink-0" />
              <span className="truncate">Collapse sidebar</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
