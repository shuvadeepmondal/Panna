"use client";

import { useCallback, useEffect, useState } from "react";
import { Cloud, HardDrive, RefreshCw, RotateCcw } from "lucide-react";
import { getDatabase } from "../../lib/db";
import { formatBytes, readStorageEstimate } from "../../lib/settings-io";
import {
  SYNC_REASON_OFFLINE,
  aggregateSyncState,
  useSyncStore,
} from "../../lib/sync";
import { NEVER_SYNCED_LABEL, formatInfoWhen } from "../../lib/item-info";
import { SyncBadge } from "../sync/sync-badge";
import { SettingRow, SettingsSection } from "./primitives";

interface ContentCounts {
  documents: number;
  notes: number;
  folders: number;
}

/**
 * The honest sync picture plus what this device is actually storing.
 * Every number on screen comes from the sync store, the database or
 * the storage estimator — nothing is invented.
 */
export function SyncStorageSection() {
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

  const [estimate, setEstimate] = useState<{
    usage: number;
    quota: number;
  } | null>(null);
  const [estimateFailed, setEstimateFailed] = useState(false);
  const [content, setContent] = useState<ContentCounts | null>(null);

  const loadCounts = useCallback(() => {
    void (async () => {
      try {
        const db = getDatabase();
        const [documents, notes, folders] = await Promise.all([
          db.table("documents").count(),
          db.table("notes").count(),
          db.table("folders").count(),
        ]);
        setContent({ documents, notes, folders });
      } catch {
        /* Storage unreachable — keep the last truthful counts. */
      }
    })();
  }, []);

  useEffect(() => {
    loadCounts();
    void refresh();
    void readStorageEstimate().then((result) => {
      if (result) setEstimate(result);
      else setEstimateFailed(true);
    });
  }, [loadCounts, refresh]);

  const state = aggregateSyncState({
    online,
    running,
    inFlight,
    failures,
    counts,
  });
  const busy = state === "syncing";
  const unavailable = state === "offline";
  const failed = state === "failed";

  const percent =
    estimate && estimate.quota > 0
      ? Math.min(100, Math.round((estimate.usage / estimate.quota) * 100))
      : null;

  return (
    <SettingsSection
      title="Sync & Storage"
      description="Panna keeps everything on this device. Sync reaches for a service when one is configured — until then, attempts fail honestly."
      icon={<Cloud size={16} strokeWidth={2.25} />}
      footer="Nothing here claims a sync that hasn’t happened. “Synced” only appears after a server confirms the record."
    >
      <SettingRow label="Status" description={
        lastConfirmedAt !== null
          ? `Last confirmed ${formatInfoWhen(lastConfirmedAt)}`
          : NEVER_SYNCED_LABEL
      }>
        <div className="flex items-center gap-2">
          <SyncBadge state={state} variant="pill" reason={lastRunError} />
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
            className="btn btn-soft h-8 gap-1.5 px-3 text-xs"
          >
            {failed ? (
              <RotateCcw size={14} aria-hidden="true" />
            ) : (
              <RefreshCw size={14} aria-hidden="true" />
            )}
            <span>{busy ? "Syncing…" : failed ? "Retry" : "Sync all"}</span>
          </button>
        </div>
      </SettingRow>

      <SettingRow
        label="Progress"
        description={
          counts
            ? `${counts.synced} of ${counts.total} records confirmed by a server`
            : "Counting records on this device…"
        }
      >
        <span className="text-sm font-semibold tabular-nums text-ink">
          {counts ? `${counts.synced}/${counts.total}` : "—"}
        </span>
      </SettingRow>

      <SettingRow
        label="On this device"
        description={
          content
            ? `${content.documents} documents · ${content.notes} notes · ${content.folders} folders`
            : "Counting…"
        }
        stacked
      >
        <div className="flex flex-wrap gap-2" />
      </SettingRow>

      <SettingRow
        label="Storage used"
        description={
          estimate
            ? `${formatBytes(estimate.usage)} of ${formatBytes(estimate.quota)} available`
            : estimateFailed
              ? "This browser can’t report storage usage."
              : "Measuring…"
        }
        stacked
      >
        <div className="w-full pt-1">
          <div
            role="meter"
            aria-label="Storage used"
            aria-valuenow={percent ?? 0}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500 ease-soft"
              style={{ width: `${percent ?? 0}%` }}
            />
          </div>
          <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-subtle">
            <HardDrive size={12} aria-hidden="true" />
            {estimate
              ? `${percent}% of quota`
              : estimateFailed
                ? "Estimate unavailable"
                : ""}
            {!online && (
              <span className="text-muted">· offline</span>
            )}
            {state === "offline" && (
              <span className="sr-only">{SYNC_REASON_OFFLINE}</span>
            )}
          </p>
        </div>
      </SettingRow>
    </SettingsSection>
  );
}
