"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";
import { useSettingsStore } from "../../lib/settings-store";

const subscribeOnline = (onChange: () => void) => {
  window.addEventListener("offline", onChange);
  window.addEventListener("online", onChange);
  return () => {
    window.removeEventListener("offline", onChange);
    window.removeEventListener("online", onChange);
  };
};

const readOnline = () => navigator.onLine;
const readOnlineServer = () => true;

/**
 * Gentle connectivity feedback: a slim strip while offline and — when
 * the preference allows it — a brief "Back online" pill when the
 * connection returns. The offline strip is safety information and
 * never switches off; the pill is a nicety and does. Never interrupts
 * writing — documents live in IndexedDB either way.
 */
export function ConnectionStatus() {
  const online = useSyncExternalStore(
    subscribeOnline,
    readOnline,
    readOnlineServer,
  );
  const backOnlineEnabled = useSettingsStore(
    (state) => state.notifications.backOnline,
  );
  const [backOnline, setBackOnline] = useState(false);
  const wasOffline = useRef(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!navigator.onLine) wasOffline.current = true;

    const handleOffline = () => {
      wasOffline.current = true;
      setBackOnline(false);
    };

    const handleOnline = () => {
      if (!wasOffline.current) return;
      wasOffline.current = false;
      setBackOnline(true);
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setBackOnline(false), 3500);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  return (
    <>
      {!online && (
        <div
          role="status"
          aria-live="polite"
          className="flex shrink-0 items-center justify-center gap-2 border-b border-butter-200 bg-butter-100 px-4 py-2 text-center text-xs font-medium text-ink-700"
        >
          <WifiOff
            size={13}
            aria-hidden="true"
            className="shrink-0 text-butter-500"
          />
          You’re offline — your notes are safe on this device.
        </div>
      )}

      {backOnline && backOnlineEnabled && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink shadow-soft animate-rise lg:top-4"
        >
          <span
            aria-hidden="true"
            className="size-1.5 shrink-0 rounded-full bg-mint-400"
          />
          Back online
        </div>
      )}
    </>
  );
}
