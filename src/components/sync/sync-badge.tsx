import {
  CloudAlert,
  CloudCheck,
  CloudOff,
  CloudSync,
  CloudUpload,
  type LucideIcon,
} from "lucide-react";
import type { SyncState } from "../../lib/sync";
import { cn } from "../../lib/utils";

/** The five states, named exactly as the product shows them. */
export const SYNC_LABELS: Record<SyncState, string> = {
  synced: "Synced",
  pending: "Pending",
  syncing: "Syncing…",
  failed: "Failed",
  offline: "Offline",
};

const SYNC_DOTS: Record<SyncState, string> = {
  synced: "bg-mint-400",
  pending: "animate-pulse bg-butter-400",
  syncing: "animate-pulse bg-lavender-400",
  failed: "bg-danger",
  offline: "bg-ink-300",
};

const SYNC_ICONS: Record<SyncState, LucideIcon> = {
  synced: CloudCheck,
  pending: CloudUpload,
  syncing: CloudSync,
  failed: CloudAlert,
  offline: CloudOff,
};

const SYNC_PILLS: Record<SyncState, string> = {
  synced: "bg-mint-100 text-mint-500",
  pending: "bg-butter-100 text-butter-500",
  syncing: "bg-lavender-100 text-lavender-500",
  failed: "bg-danger-softer text-danger-ink",
  offline: "bg-surface-sunken text-ink-500",
};

interface SyncBadgeProps {
  state: SyncState;
  /**
   * `dot` is the quiet text-and-dot mark for lists; `pill` is the tinted
   * badge the Info panel uses. Both carry the same friendly label.
   */
  variant?: "dot" | "pill";
  /** Failure reason, shown as the tooltip. */
  reason?: string | null;
  className?: string;
}

/** One sync state, named and coloured the same way everywhere. */
export function SyncBadge({
  state,
  variant = "dot",
  reason,
  className,
}: SyncBadgeProps) {
  const label = SYNC_LABELS[state];
  const title =
    state === "failed" && reason ? `${label} — ${reason}` : label;

  if (variant === "pill") {
    const Icon = SYNC_ICONS[state];
    return (
      <span
        title={title}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
          SYNC_PILLS[state],
          className,
        )}
      >
        <Icon size={12} className="shrink-0" aria-hidden="true" />
        {label}
      </span>
    );
  }

  return (
    <span
      title={title}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-ink-600",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 shrink-0 rounded-full", SYNC_DOTS[state])}
      />
      {label}
    </span>
  );
}
