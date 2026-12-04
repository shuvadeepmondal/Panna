"use client";

import { Settings } from "lucide-react";
import { AboutSection } from "./about";
import { AppearanceSection } from "./appearance";
import { EditorPrefsSection } from "./editor-prefs";
import { ImportExportSection } from "./import-export";
import { NotificationsSection } from "./notifications";
import { PrivacySection } from "./privacy";
import { SyncStorageSection } from "./sync-storage";

/**
 * Settings: one calm column of cards, mobile-first. Each section is a
 * self-contained component so a preference lives in exactly one place.
 */
export function SettingsScreen() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="mb-6 flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-strong shadow-xs"
        >
          <Settings size={18} strokeWidth={2.25} />
        </span>
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
            Settings
          </h1>
          <p className="mt-0.5 text-xs text-muted sm:text-sm">
            How Panna looks, writes and looks after your work on this device.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-5">
        <AppearanceSection />
        <EditorPrefsSection />
        <SyncStorageSection />
        <NotificationsSection />
        <ImportExportSection />
        <PrivacySection />
        <AboutSection />
      </div>
    </div>
  );
}
