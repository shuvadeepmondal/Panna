"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { cn } from "../../lib/utils";
import { IconButton } from "./icon-button";
import { BOTTOM_NAV_ITEMS, activeNavId } from "./nav-items";

/** Compact app bar above the full-screen editor. */
export function MobileTopBar() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4 lg:hidden">
      <div className="flex min-w-0 items-center gap-2">
        <Image
          src="/panna.png"
          alt="Panna"
          width={26}
          height={26}
          className="size-[26px] shrink-0"
        />
        <span className="truncate text-[15px] font-semibold tracking-tight text-ink">
          Panna
        </span>
      </div>
      <IconButton aria-label="Search" title="Search">
        <Search size={18} />
      </IconButton>
    </header>
  );
}

/** Primary destinations for phones and tablets. */
export function MobileBottomBar() {
  const activeId = activeNavId(usePathname());

  return (
    <nav
      aria-label="Primary"
      className="flex shrink-0 items-stretch justify-around border-t border-line bg-surface px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      {BOTTOM_NAV_ITEMS.map((item) => {
        const active = item.id === activeId;
        const className =
          "group flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-1";
        const pill = cn(
          "grid h-8 w-14 place-items-center rounded-full transition-colors",
          active
            ? "bg-primary-soft text-peach-600"
            : "text-ink-500 group-hover:text-ink-700",
        );
        const label = cn(
          "w-full truncate text-center text-[11px] font-medium leading-none",
          active
            ? "text-peach-700"
            : "text-ink-500 group-hover:text-ink-700",
        );
        const content = (
          <>
            <span className={pill}>
              <item.icon size={20} strokeWidth={active ? 2.25 : 2} />
            </span>
            <span className={label}>{item.label}</span>
          </>
        );

        return item.href ? (
          <Link
            key={item.id}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={className}
          >
            {content}
          </Link>
        ) : (
          <button
            key={item.id}
            type="button"
            aria-current={active ? "page" : undefined}
            className={className}
          >
            {content}
          </button>
        );
      })}
    </nav>
  );
}

/**
 * Floating create action, clear of the bottom bar and safe area.
 *
 * Quick Notes carry their own create button in the page header, so the
 * document-focused action steps aside there instead of competing with it.
 */
export function CreateButton() {
  const pathname = usePathname();
  if (pathname.startsWith("/quick-notes")) return null;

  return (
    <button
      type="button"
      aria-label="New document"
      title="New document"
      className="absolute right-4 bottom-[calc(5rem_+_env(safe-area-inset-bottom))] z-10 grid size-14 place-items-center rounded-full bg-primary text-on-primary shadow-[0_14px_30px_-10px_rgb(244_128_79/0.6),0_2px_6px_-2px_rgb(47_42_37/0.12)] transition duration-200 ease-soft hover:bg-primary-strong active:scale-95 lg:hidden"
    >
      <Plus size={26} strokeWidth={2.5} />
    </button>
  );
}
