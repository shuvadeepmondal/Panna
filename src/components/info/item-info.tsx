"use client";

import {
  Calendar,
  Cloud,
  Clock,
  HardDrive,
  User,
  type LucideIcon,
} from "lucide-react";
import type { AutosavePhase } from "../../lib/autosave";
import {
  ITEM_CREATOR,
  ITEM_CREATOR_HINT,
  describeLastSynced,
  formatInfoWhen,
} from "../../lib/item-info";
import { deriveSyncState, useSyncStore } from "../../lib/sync";
import { cn } from "../../lib/utils";
import { SyncBadge } from "../sync/sync-badge";
import { SyncItemButton } from "../sync/sync-item-button";

type InfoKind = "document" | "note";

const KIND_LABELS: Record<InfoKind, string> = {
  document: "Document",
  note: "Quick note",
};

/** What the local autosave is doing — never a claim about the cloud. */
const LOCAL_LABELS: Record<AutosavePhase, string> = {
  saved: "Saved on this device",
  saving: "Saving…",
  unsaved: "Unsaved changes",
  error: "Couldn’t save on this device",
};

const LOCAL_DOTS: Record<AutosavePhase, string> = {
  saved: "bg-mint-400",
  saving: "animate-pulse bg-lavender-400",
  unsaved: "animate-pulse bg-butter-400",
  error: "bg-danger",
};

interface ItemInfoPanelProps {
  kind: InfoKind;
  /** Record id, so runtime sync signals (in flight, failures) apply here too. */
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  lastSyncedAt: number | null;
  /** Where the write to *this device* has got to. Never the cloud. */
  localPhase: AutosavePhase;
}

/**
 * The Info panel: one document's or note's whole story on a single sheet.
 *
 * Local saving and cloud synchronization live in separate, clearly named
 * sections because they are separate ideas — a green "Saved on this device"
 * must never read as "synced". Every value comes straight from storage:
 * nothing here is estimated, rounded into a lie, or filled in for effect.
 */
export function ItemInfoPanel({
  kind,
  id,
  title,
  createdAt,
  updatedAt,
  lastSyncedAt,
  localPhase,
}: ItemInfoPanelProps) {
  const online = useSyncStore((state) => state.online);
  const inFlight = useSyncStore((state) => state.inFlight);
  const failures = useSyncStore((state) => state.failures);
  const syncOne = useSyncStore((state) => state.syncOne);

  const syncState = deriveSyncState(
    { id, updatedAt, lastSyncedAt },
    { online, inFlight, failures },
  );
  const failureReason = failures[id] ?? null;
  const heading = title.trim() === "" ? "Untitled" : title;

  return (
    <section aria-label="Item info" className="flex flex-col gap-3.5">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-subtle uppercase">
          {KIND_LABELS[kind]}
        </p>
        <h3 className="mt-1 text-lg font-bold tracking-tight break-words text-ink">
          {heading}
        </h3>
      </div>

      <dl className="overflow-hidden rounded-2xl border border-line bg-surface">
        <InfoRow
          icon={User}
          label="Creator"
          value={ITEM_CREATOR}
          hint={ITEM_CREATOR_HINT}
        />
        <InfoRow
          icon={Calendar}
          label="Created"
          value={formatInfoWhen(createdAt)}
        />
        <InfoRow
          icon={Clock}
          label="Modified"
          value={formatInfoWhen(updatedAt)}
        />
      </dl>

      {/* Local saving: this device only, and proud of it. */}
      <div
        aria-label="Local saving"
        className="rounded-2xl border border-line bg-mint-50 p-3.5"
      >
        <p className="flex items-center gap-2 text-xs font-semibold text-ink-700">
          <HardDrive size={14} className="text-mint-500" aria-hidden="true" />
          On this device
        </p>
        <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-ink">
          <span
            aria-hidden="true"
            className={cn("size-2 shrink-0 rounded-full", LOCAL_DOTS[localPhase])}
          />
          {LOCAL_LABELS[localPhase]}
        </p>
        <p className="mt-1.5 text-xs leading-5 text-muted">
          Local saving writes straight to this device as you work. It never
          waits on — and never means — a cloud sync.
        </p>
      </div>

      {/* Cloud sync: confirmed by the server, or honestly not at all. */}
      <div
        aria-label="Cloud sync"
        className="rounded-2xl border border-line bg-lavender-50 p-3.5"
      >
        <p className="flex items-center gap-2 text-xs font-semibold text-ink-700">
          <Cloud size={14} className="text-lavender-500" aria-hidden="true" />
          Cloud sync
        </p>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <SyncBadge state={syncState} variant="pill" reason={failureReason} />
          <SyncItemButton
            state={syncState}
            reason={failureReason}
            itemName={heading}
            onSync={() => void syncOne(id)}
            showLabel
          />
        </div>
        <dl className="mt-2.5 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-xs text-muted">Last successful sync</dt>
            <dd className="text-xs font-semibold tabular-nums text-ink-700">
              {describeLastSynced(lastSyncedAt)}
            </dd>
          </div>
        </dl>
        <p className="mt-2 text-xs leading-5 text-muted">
          The date moves only once the server confirms the sync — saving to
          this device never updates it.
        </p>
      </div>
    </section>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-3.5 py-2.5 last:border-b-0">
      <dt className="flex min-w-0 items-center gap-2 text-xs font-medium text-subtle">
        <Icon size={14} className="shrink-0" aria-hidden="true" />
        {label}
      </dt>
      <dd className="flex min-w-0 items-baseline gap-1.5 text-right">
        <span className="truncate text-sm font-semibold tabular-nums text-ink">
          {value}
        </span>
        {hint && (
          <>
            {" "}
            <span className="shrink-0 text-[11px] font-medium text-subtle">
              ({hint})
            </span>
          </>
        )}
      </dd>
    </div>
  );
}
