import type { Metadata } from "next";
import Image from "next/image";
import { OfflineRetry } from "../../src/components/pwa/offline-retry";

export const metadata: Metadata = {
  title: "You’re offline",
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Served by the service worker when a document was never cached and the
 * network is unreachable. Reassuring, on-brand, and points back at the
 * notebook living on the device.
 */
export default function OfflinePage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <Image
        src="/icons/icon-512.png"
        alt=""
        width={80}
        height={80}
        unoptimized
        className="size-20 rounded-2xl shadow-soft"
      />
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">
        You’re offline
      </h1>
      <p className="max-w-sm text-sm leading-relaxed text-ink-500">
        Your notes are safe on this device — keep writing. Panna will
        reconnect when you’re back online.
      </p>
      <OfflineRetry />
    </div>
  );
}
