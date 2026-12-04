"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "panna:install-dismissed";

/**
 * Friendly, one-time install card. Appears only when the browser offers
 * installation (Android and desktop Chromium), never inside an installed
 * window, and stays quiet once dismissed.
 */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    if (window.localStorage.getItem(DISMISSED_KEY)) return;

    const handlePrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      window.setTimeout(() => setVisible(true), 1500);
    };

    const handleInstalled = () => {
      setVisible(false);
      setDeferred(null);
    };

    window.addEventListener("beforeinstallprompt", handlePrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handlePrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (!visible || !deferred) return null;

  const dismiss = () => {
    window.localStorage.setItem(DISMISSED_KEY, "1");
    setVisible(false);
    setDeferred(null);
  };

  const install = async () => {
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") {
      setVisible(false);
    } else {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    }
    setDeferred(null);
  };

  return (
    <div
      role="dialog"
      aria-label="Install Panna"
      className="fixed inset-x-0 bottom-36 z-50 flex justify-center px-4 lg:bottom-8"
    >
      <div className="flex w-full max-w-md items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-soft animate-rise">
        <Image
          src="/icons/icon-192.png"
          alt=""
          width={44}
          height={44}
          unoptimized
          className="size-11 shrink-0 rounded-xl"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink">Install Panna</p>
          <p className="text-xs leading-snug text-ink-500">
            Keep your notebook one tap away — ready even offline.
          </p>
        </div>
        <button
          type="button"
          onClick={install}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-on-primary transition-colors duration-150 ease-soft hover:bg-primary-strong"
        >
          <Download size={14} aria-hidden="true" />
          Install
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install suggestion"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-400 transition-colors hover:bg-cream-100 hover:text-ink-700"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
