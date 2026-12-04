"use client";

import { useRef, useState } from "react";
import { Download, FileUp, FileWarning } from "lucide-react";
import { getDatabase } from "../../lib/db";
import type { Folder, LibraryDocument } from "../../lib/documents";
import { fetchLibrary } from "../../lib/documents";
import type { QuickNote } from "../../lib/quick-notes";
import { loadQuickNotes } from "../../lib/quick-notes";
import {
  buildExportPayload,
  exportFileName,
  mergeImportedRecords,
  parseImport,
  type ImportCounts,
} from "../../lib/settings-io";
import { SettingRow, SettingsSection } from "./primitives";

type Phase = "idle" | "working" | "done" | "error";

/**
 * A real JSON snapshot out, a validated JSON file back in. Import
 * merges with the newest `updatedAt` winning and never trusts a
 * `lastSyncedAt` from the file — only this device’s transport may
 * confirm a sync.
 */
export function ImportExportSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [counts, setCounts] = useState<ImportCounts | null>(null);

  const handleExport = async () => {
    setPhase("working");
    setMessage(null);
    setCounts(null);
    try {
      const [library, notes] = await Promise.all([
        fetchLibrary(),
        loadQuickNotes(),
      ]);
      const payload = buildExportPayload({
        folders: library.folders,
        documents: library.documents,
        notes,
      });
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = exportFileName();
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setPhase("done");
      setMessage(
        `Exported ${payload.documents.length} documents, ${payload.folders.length} folders and ${payload.notes.length} notes.`,
      );
    } catch {
      setPhase("error");
      setMessage("That export couldn’t be created. Please try again.");
    }
  };

  const handleFile = async (file: File) => {
    setPhase("working");
    setMessage(null);
    setCounts(null);
    try {
      const text = await file.text();
      const result = parseImport(text);
      if (!result.ok) {
        setPhase("error");
        setMessage(result.error ?? "That file couldn’t be read.");
        return;
      }

      const [library, notes] = await Promise.all([
        fetchLibrary(),
        loadQuickNotes(),
      ]);

      const folders = mergeImportedRecords<Folder>(
        library.folders,
        result.folders,
      );
      const documents = mergeImportedRecords<LibraryDocument>(
        library.documents,
        result.documents,
      );
      const mergedNotes = mergeImportedRecords<QuickNote>(
        notes,
        result.notes,
      );

      // Write through Dexie only after the merge is decided, so a
      // failed write never half-imports.
      const db = getDatabase();
      await db.transaction(
        "rw",
        db.table("folders"),
        db.table("documents"),
        db.table("notes"),
        async () => {
          await db.table("folders").bulkPut(folders.keep);
          await db.table("documents").bulkPut(documents.keep);
          await db.table("notes").bulkPut(mergedNotes.keep);
        },
      );

      const merged: ImportCounts = {
        folders: folders.added,
        documents: documents.added,
        notes: mergedNotes.added,
        skipped:
          folders.skipped + documents.skipped + mergedNotes.skipped,
        invalid: result.counts.invalid,
      };
      setCounts(merged);
      setPhase("done");
      setMessage(
        `Imported ${merged.documents} documents, ${merged.folders} folders and ${merged.notes} notes` +
          (merged.skipped > 0 ? ` · kept newer local copies of ${merged.skipped}` : "") +
          (merged.invalid > 0 ? ` · skipped ${merged.invalid} unreadable entries` : "") +
          ".",
      );
    } catch {
      setPhase("error");
      setMessage("That file couldn’t be imported. Nothing was changed.");
    }
  };

  return (
    <SettingsSection
      title="Import & Export"
      description="Take your writing with you as a plain JSON file, or bring an export back onto this device."
      icon={<FileUp size={16} strokeWidth={2.25} />}
      footer="Imports merge with what’s already here: the newest edit wins, and a file can never mark anything as synced."
    >
      <SettingRow
        label="Export"
        description="Downloads every document (trash included), folder and quick note as one JSON file."
        stacked
      >
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={phase === "working"}
          className="btn btn-primary w-full sm:w-auto"
        >
          <Download size={16} aria-hidden="true" />
          Export JSON
        </button>
      </SettingRow>

      <SettingRow
        label="Import"
        description="Choose a Panna export to merge into this device. Existing newer edits are kept."
        stacked
      >
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          aria-label="Panna export file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void handleFile(file);
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={phase === "working"}
          className="btn btn-soft w-full sm:w-auto"
        >
          <FileUp size={16} aria-hidden="true" />
          Choose file…
        </button>
      </SettingRow>

      {message && (
        <div
          role="status"
          aria-live="polite"
          className={
            phase === "error"
              ? "flex items-start gap-2 border-t border-danger-tint bg-danger-softer px-4 py-3 text-xs font-medium text-danger-ink sm:px-5"
              : "flex items-start gap-2 border-t border-line bg-surface-sunken px-4 py-3 text-xs font-medium text-ink-700 sm:px-5"
          }
        >
          {phase === "error" && (
            <FileWarning
              size={14}
              aria-hidden="true"
              className="mt-0.5 shrink-0"
            />
          )}
          <span>{message}</span>
          {counts && counts.invalid > 0 && phase !== "error" && (
            <span className="sr-only">
              {counts.invalid} entries were unreadable and skipped.
            </span>
          )}
        </div>
      )}
    </SettingsSection>
  );
}
