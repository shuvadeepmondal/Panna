import { Suspense } from "react";
import type { Metadata } from "next";
import { DocumentEditorRoute } from "../../../src/components/editor/document-editor-route";

export const metadata: Metadata = {
  title: "Write · Panna",
  description: "The writing canvas for one document from your library.",
};

/**
 * The document id only exists at request time, so this route renders
 * per-request: there is no useful static shell to paint first, and the
 * chrome around the canvas legitimately reads the live URL. Opting out of
 * instant-navigation validation keeps the build honest about that.
 */
export const instant = false;

/**
 * The id lives in the URL, which is only known at runtime — so the canvas
 * streams in behind a boundary while the shell around it prerenders.
 */
export default function DocumentPage() {
  return (
    <Suspense fallback={<EditorFallback />}>
      <DocumentEditorRoute />
    </Suspense>
  );
}

function EditorFallback() {
  return (
    <div
      role="status"
      aria-label="Opening document"
      aria-busy="true"
      className="mx-auto w-full max-w-3xl px-6 py-8 sm:px-8"
    >
      <div className="card animate-pulse space-y-4 p-8 sm:p-10">
        <span className="block h-8 w-2/3 rounded-full bg-surface-sunken" />
        <span className="block h-3 w-full rounded-full bg-surface-sunken" />
        <span className="block h-3 w-5/6 rounded-full bg-surface-sunken" />
        <span className="block h-3 w-3/5 rounded-full bg-surface-sunken" />
      </div>
    </div>
  );
}
