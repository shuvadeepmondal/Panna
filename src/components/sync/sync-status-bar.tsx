"use client";

import { useEffect } from "react";
import { RefreshCw, RotateCcw } from "lucide-react";
import {
  SYNC_REASON_OFFLINE,
  aggregateSyncState,
  useSyncStore,
} from "../../lib/sync";
import { NEVER_SYNCED_LABEL, formatInfoWhen } from "../../lib/item-info";
import { SyncBadge } from "./sync-badge";

/**
 * The ambient sync status: one quiet strip under the workspace chrome that
 * always says what synchronization is doing — the aggregate of every real
 * record on the device, the last time a server confirmed anything, and the
 * global Sync all / Retry action. Connectivity is tracked here so the
 * store's view of the world is corrected the moment the browser reports it.
 */
export function SyncStatusBar() {
  const online = useSyncStore((state) => state.online);
  const running = useSyncStore((state) => state.running);
  const inFlight = useSyncStore((state) => state.inFlight);
  const failures = useSyncStore((state) => state.failures);
  const counts = useSyncStore((state) => state.counts);
  const lastConfirmedAt = useSyncStore((state) => state.lastConfirmedAt);
  const lastRunError = useSyncStore((state) => state.lastRunError);
  const syncAll = useSyncStore((state) => state.syncAll);
  const retryFailed = useSyncStore((state) => state.retryFailed);
  const refresh = useSyncStore((state) => state.refresh);

  useEffect(() => {
    const update = () => {
      const isOnline = navigator.onLine;
      useSyncStore.setState((state) => {
        if (!isOnline) return { online: false };
        // Back online: an attempt refused for connectivity was never a
        // real failure, so the offline reason stops counting as one.
        const failures = Object.fromEntries(
          Object.entries(state.failures).filter(
            ([, reason]) => reason !== SYNC_REASON_OFFLINE,
          ),
        );
        return { online: true, failures };
      });
    };

    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    void refresh();

    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [refresh]);

  const state = aggregateSyncState({
    online,
    running,
    inFlight,
    failures,
    counts,
  });
  const failed = state === "failed";
  const busy = state === "syncing";
  const unavailable = state === "offline";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Sync status"
      className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2 sm:px-6 lg:px-8"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <SyncBadge state={state} variant="pill" reason={lastRunError} />
        <span className="min-w-0 truncate text-xs text-subtle">
          {lastConfirmedAt !== null
            ? `Last synced ${formatInfoWhen(lastConfirmedAt)}`
            : NEVER_SYNCED_LABEL}
        </span>
      </div>

      <button
        type="button"
        onClick={() => void (failed ? retryFailed() : syncAll())}
        disabled={busy || unavailable}
        title={
          unavailable
            ? "You’re offline — sync resumes when you’re back"
            : failed
              ? (lastRunError ?? "Retry sync")
              : "Sync every document and note now"
        }
        className="btn btn-soft h-8 shrink-0 gap-1.5 px-3 text-xs"
      >
        {failed ? (
          <RotateCcw size={14} aria-hidden="true" />
        ) : (
          <RefreshCw size={14} aria-hidden="true" />
        )}
        <span>{busy ? "Syncing…" : failed ? "Retry" : "Sync all"}</span>
      </button>
    </div>
  );
}
