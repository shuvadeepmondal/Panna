"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FileQuestion } from "lucide-react";
import { DocumentEditor } from "./document-editor";

/**
 * Binds the writing canvas to the document in the URL.
 *
 * The id is read on the client so the route stays a plain static shell —
 * nothing here waits on the server, and a refresh lands back on exactly
 * the same document. The key forces a clean canvas per document, so
 * switching documents never carries words or undo history across.
 */
export function DocumentEditorRoute() {
  const params = useParams<{ id?: string }>();
  const documentId = typeof params?.id === "string" ? params.id : "";

  if (documentId === "") {
    return (
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center gap-5 px-6 pb-16 text-center sm:px-8">
        <span
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-2xl bg-surface-sunken text-ink-400"
        >
          <FileQuestion size={22} />
        </span>
        <div className="flex flex-col gap-2">
          <h1 className="text-base font-semibold tracking-tight text-ink sm:text-lg">
            No document selected
          </h1>
          <p className="mx-auto max-w-sm text-sm leading-6 text-muted">
            Pick one from your library and it will open right here.
          </p>
        </div>
        <Link href="/library" className="btn btn-primary">
          Open Library
        </Link>
      </div>
    );
  }

  return <DocumentEditor key={documentId} documentId={documentId} />;
}
