import {
  CloudCheck,
  CloudOff,
  CloudUpload,
  LoaderCircle,
  RotateCcw,
} from "lucide-react";
import type { SyncState } from "../../lib/sync";
import { cn } from "../../lib/utils";

/** What the button invites you to do in each state. */
const ACTION_LABELS: Record<SyncState, string> = {
  synced: "Sync now",
  pending: "Sync now",
  syncing: "Syncing…",
  failed: "Retry",
  offline: "Offline",
};

const ICONS: Record<SyncState, typeof CloudUpload> = {
  synced: CloudCheck,
  pending: CloudUpload,
  syncing: LoaderCircle,
  failed: RotateCcw,
  offline: CloudOff,
};

const ICON_TONES: Record<SyncState, string> = {
  synced: "text-mint-500",
  pending: "text-ink-400",
  syncing: "text-lavender-500",
  failed: "text-danger",
  offline: "text-ink-300",
};

/** How the control describes itself to a screen reader. */
const ARIA_STATES: Record<SyncState, string> = {
  synced: "Synced. Sync again",
  pending: "Pending. Sync now",
  syncing: "Syncing…",
  failed: "Failed. Retry sync",
  offline: "Offline. Sync unavailable",
};

const BUTTON_TONES: Record<SyncState, string> = {
  synced: "hover:bg-mint-50 hover:text-mint-500",
  pending: "hover:bg-surface-sunken hover:text-ink-800",
  syncing: "",
  failed: "hover:bg-danger-softer hover:text-danger-ink",
  offline: "",
};

interface SyncItemButtonProps {
  state: SyncState;
  /** Attempts this record again — the engine clears a stale failure. */
  onSync: () => void;
  /** Failure reason, folded into the accessible name. */
  reason?: string | null;
  /** Item name for the accessible name, e.g. a document title. */
  itemName?: string;
  /** Adds the friendly action label beside the icon (Info panel). */
  showLabel?: boolean;
  className?: string;
}

/**
 * The per-document and per-note sync control. One button, five honest
 * faces: it invites a sync while pending, spins while an attempt is in
 * flight, offers a retry after a real failure, glows mint once the
 * server has confirmed, and stands down while offline.
 */
export function SyncItemButton({
  state,
  onSync,
  reason,
  itemName,
  showLabel = false,
  className,
}: SyncItemButtonProps) {
  const Icon = ICONS[state];
  const disabled = state === "syncing" || state === "offline";
  const description =
    state === "failed" && reason
      ? `Failed — ${reason}. Retry sync`
      : ARIA_STATES[state];
  const ariaLabel = itemName ? `${itemName}: ${description}` : description;

  return (
    <button
      type="button"
      onClick={onSync}
      disabled={disabled}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={cn(
        "btn btn-ghost size-8 shrink-0 rounded-lg p-0 text-ink-400",
        BUTTON_TONES[state],
        disabled && "cursor-not-allowed opacity-70",
        showLabel && "h-8 w-auto gap-1.5 px-2.5 text-xs font-semibold",
        className,
      )}
    >
      <Icon
        size={showLabel ? 14 : 16}
        className={cn("shrink-0", ICON_TONES[state], state === "syncing" && "animate-spin")}
        aria-hidden="true"
      />
      {showLabel && <span>{ACTION_LABELS[state]}</span>}
    </button>
  );
}
