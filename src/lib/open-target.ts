/**
 * Handing a search result to the screen that can actually open it.
 *
 * The search box sits above every route, but only the library knows how to
 * open a document or a folder and only Quick Notes knows how to open a note
 * — and those screens may be a navigation away. The chosen result is armed
 * here, then spent by whichever screen is on the matching route: straight
 * away when it is already there, or as soon as it has mounted.
 */

export type OpenTargetKind = "document" | "note" | "folder";

export interface OpenTarget {
  kind: OpenTargetKind;
  id: string;
  /** The route that has to be on screen before the target may be spent. */
  route: string;
  /** Folder to reveal alongside an opened document. */
  folderId?: string | null;
}

const OPEN_TARGET_EVENT = "panna:open-target";

let pending: OpenTarget | null = null;

/** Arms a result and nudges every screen that might be able to spend it. */
export function armOpenTarget(target: OpenTarget): void {
  pending = target;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_TARGET_EVENT));
  }
}

/**
 * Spends the pending target, but only when this screen is the one it was
 * meant for. Anything else leaves it untouched for the right screen to take.
 */
export function takeOpenTarget(
  kind: OpenTargetKind,
  route: string,
): OpenTarget | null {
  if (!pending || pending.kind !== kind || pending.route !== route) return null;

  const target = pending;
  pending = null;
  return target;
}

/** Fires whenever a result is armed, so an already-open screen can react. */
export function onOpenTarget(handler: () => void): () => void {
  const listener = () => handler();
  window.addEventListener(OPEN_TARGET_EVENT, listener);
  return () => window.removeEventListener(OPEN_TARGET_EVENT, listener);
}
