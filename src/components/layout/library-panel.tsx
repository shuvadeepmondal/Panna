import { FileText, Plus, Search } from "lucide-react";
import { IconButton } from "./icon-button";

export function LibraryPanel() {
  return (
    <aside
      aria-label="Document library"
      className="hidden w-72 shrink-0 flex-col border-r border-line bg-surface lg:flex xl:w-80"
    >
      <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-line px-5">
        <h2 className="truncate text-[15px] font-semibold tracking-tight text-ink">
          Library
        </h2>
        <div className="flex items-center gap-0.5">
          <IconButton aria-label="Search documents" title="Search documents">
            <Search size={17} />
          </IconButton>
          <IconButton aria-label="New document" title="New document">
            <Plus size={17} />
          </IconButton>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <span
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-peach-600"
        >
          <FileText size={22} strokeWidth={2} />
        </span>
        <p className="text-sm font-semibold text-ink">No documents yet</p>
        <p className="max-w-52 text-xs leading-5 text-muted">
          Notes you write will show up here.
        </p>
      </div>
    </aside>
  );
}
