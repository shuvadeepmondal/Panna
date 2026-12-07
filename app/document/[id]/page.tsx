import { Suspense } from "react";
import type { Metadata } from "next";
import { DocumentEditorRoute } from "../../../src/components/editor/document-editor-route";
import { PannaLoader } from "../../../src/components/shared/panna-loader";
import {
  DOCUMENT_DESCRIPTION,
  DOCUMENT_TITLE,
  pageOpenGraph,
  pageTwitter,
} from "../../../src/lib/seo";

/**
 * The canvas holds the reader's own writing: never indexed, never
 * followed into — search engines get the public pages, not private
 * documents.
 */
export const metadata: Metadata = {
  title: DOCUMENT_TITLE,
  description: DOCUMENT_DESCRIPTION,
  robots: {
    index: false,
    follow: false,
  },
  openGraph: pageOpenGraph(
    `${DOCUMENT_TITLE} | Panna`,
    DOCUMENT_DESCRIPTION,
  ),
  twitter: pageTwitter(`${DOCUMENT_TITLE} | Panna`, DOCUMENT_DESCRIPTION),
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

/** The branded mark, on screen only while the canvas streams in. */
function EditorFallback() {
  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center px-6 py-10">
      <PannaLoader
        size="md"
        showWordmark
        caption="Opening your document…"
        label="Opening document"
      />
    </div>
  );
}
