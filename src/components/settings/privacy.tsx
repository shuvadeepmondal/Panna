"use client";

import { useState } from "react";
import { Eraser, Search, ShieldCheck } from "lucide-react";
import { getDatabase } from "../../lib/db";
import { clearRecentSearches } from "../../lib/search";
import { ConfirmDialog } from "../library/confirm-dialog";
import { SettingRow, SettingsSection } from "./primitives";

/**
 * What actually leaves this device: nothing. These controls only clear
 * local records — recent searches, or every document, folder and note
 * in the database. Preferences survive an erase.
 */
export function PrivacySection() {
  const [confirmErase, setConfirmErase] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const handleClearSearches = async () => {
    await clearRecentSearches();
    setStatus("Recent searches cleared.");
  };

  const handleErase = async () => {
    setConfirmErase(false);
    try {
      const db = getDatabase();
      await db.delete();
      setStatus(
        "Everything on this device was erased. Your preferences were kept.",
      );
    } catch {
      setStatus("That couldn’t be completed. Please try again.");
    }
  };

  return (
    <>
      <SettingsSection
        title="Privacy & Security"
        description="Panna is local-first: your writing lives in this browser’s storage and never leaves the device. There is no account and no server copy."
        icon={<ShieldCheck size={16} strokeWidth={2.25} />}
        footer="Clearing data here only affects this device. Exports you’ve already downloaded are untouched."
      >
        <SettingRow
          label="Recent searches"
          description="The short list of queries the search box remembers. Clearing it doesn’t touch any documents."
          stacked
        >
          <button
            type="button"
            onClick={() => void handleClearSearches()}
            className="btn btn-soft w-full sm:w-auto"
          >
            <Search size={16} aria-hidden="true" />
            Clear recent searches
          </button>
        </SettingRow>

        <SettingRow
          label="Erase everything"
          description="Deletes every document, folder and quick note in this browser. Preferences and the installed app stay. This can’t be undone — export first if you want a copy."
          stacked
        >
          <button
            type="button"
            onClick={() => setConfirmErase(true)}
            className="btn w-full border border-danger-tint bg-danger-softer text-danger-ink hover:bg-danger-tint sm:w-auto"
          >
            <Eraser size={16} aria-hidden="true" />
            Erase all local data
          </button>
        </SettingRow>

        {status && (
          <p
            role="status"
            aria-live="polite"
            className="border-t border-line px-4 py-3 text-xs font-medium text-ink-700 sm:px-5"
          >
            {status}
          </p>
        )}
      </SettingsSection>

      <ConfirmDialog
        open={confirmErase}
        title="Erase everything on this device?"
        description="Every document, folder and quick note will be deleted from this browser. This can’t be undone. Export your writing first if you want to keep it."
        confirmLabel="Erase everything"
        destructive
        onConfirm={() => void handleErase()}
        onCancel={() => setConfirmErase(false)}
      />
    </>
  );
}
