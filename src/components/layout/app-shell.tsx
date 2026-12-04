import type { ReactNode } from "react";
import { ConnectionStatus } from "../pwa/connection-status";
import { InstallPrompt } from "../pwa/install-prompt";
import { SearchDialog } from "../search/search-dialog";
import { SyncStatusBar } from "../sync/sync-status-bar";
import { LibraryPanel } from "./library-panel";
import { CreateButton, MobileBottomBar, MobileTopBar } from "./mobile-chrome";
import { SettingsRuntime } from "./settings-runtime";
import { Sidebar } from "./sidebar";
import { WorkspaceHeader } from "./workspace-header";

/**
 * Responsive application frame.
 *
 * Desktop (lg+): navigation sidebar, document library, main workspace.
 * Mobile: app bar, full-screen editor, bottom navigation and create button.
 * Page content is rendered once, in the shared workspace slot.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex h-dvh w-full overflow-hidden bg-canvas">
      <SettingsRuntime />
      <Sidebar />
      <LibraryPanel />

      <section className="relative flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        <WorkspaceHeader />
        <ConnectionStatus />
        <SyncStatusBar />

        <main className="min-h-0 flex-1 overflow-y-auto bg-surface pb-24 sm:bg-canvas lg:pb-0">
          {children}
        </main>

        <CreateButton />
        <MobileBottomBar />
      </section>

      <SearchDialog />
      <InstallPrompt />
    </div>
  );
}
