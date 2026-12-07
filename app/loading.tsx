import { PannaLoader } from "../src/components/shared/panna-loader";

/**
 * The one route-transition loader.
 *
 * Shown inside the shared workspace slot whenever a page segment
 * suspends — a first visit to a document, a slow navigation, a streamed
 * shell — so the sidebar, the header and the page chrome stay exactly
 * where they are while the content catches up. Routes that render
 * instantly never show it: there is nothing to wait for.
 */
export default function Loading() {
  return (
    <div className="flex min-h-full w-full items-center justify-center px-6 py-16">
      <PannaLoader size="lg" showWordmark label="Loading Panna" />
    </div>
  );
}
