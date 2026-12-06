"use client";

import { Settings } from "lucide-react";
import { AboutSection } from "./about";
import { AppearanceSection } from "./appearance";
import { EditorPrefsSection } from "./editor-prefs";
import { ImportExportSection } from "./import-export";
import { NotificationsSection } from "./notifications";
import { PrivacySection } from "./privacy";
import { ProfileSection } from "./profile";
import { SyncStorageSection } from "./sync-storage";

/**
 * Settings: one calm column of cards, mobile-first. Each section is a
 * self-contained component so a preference lives in exactly one place.
 *
 * The heading rides the same sticky, fixed-height bar as Library and
 * Quick Notes, so moving between routes never nudges the content.
 */
export function SettingsScreen() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-20 h-16 shrink-0 border-b border-line bg-surface sm:bg-canvas">
        <div className="mx-auto flex h-full w-full max-w-3xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-ink shadow-xs"
          >
            <Settings size={17} />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
              Settings
            </h1>
            <p
              className="mt-0.5 truncate text-xs text-muted"
              title="How Panna looks, writes and looks after your work on this device."
            >
              How Panna looks, writes and looks after your work on this device.
            </p>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="flex flex-col gap-5">
          <ProfileSection />
          <AppearanceSection />
          <EditorPrefsSection />
          <SyncStorageSection />
          <NotificationsSection />
          <ImportExportSection />
          <PrivacySection />
          <AboutSection />
        </div>
      </div>
    </div>
  );
}
