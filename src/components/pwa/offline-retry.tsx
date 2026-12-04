"use client";

/** Reloads the page so a returning connection can fetch fresh content. */
export function OfflineRetry() {
  return (
    <button
      type="button"
      className="btn btn-primary"
      onClick={() => window.location.reload()}
    >
      Try again
    </button>
  );
}
