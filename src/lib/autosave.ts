/**
 * Conflict-safe autosave.
 *
 * Writing continuously — a title field, a canvas — looks simple and is not.
 * Keystrokes arrive while an earlier write is still in flight, a write can
 * fail and need another attempt, and a record may have moved on underneath
 * us. This module owns that choreography once, so no screen has to.
 *
 * The engine is deliberately storage-agnostic and dependency-free: it only
 * knows how to ask an adapter to read and to write. Debouncing, coalescing,
 * overlap handling, backoff and conflict resolution all live here.
 */

/** What a screen should be showing about the record right now. */
export type AutosavePhase = "saved" | "unsaved" | "saving" | "error";

/** One queued edit: the payload and when it was made. */
interface PendingWrite<T> {
  payload: T;
  editedAt: number;
}

/** The record as storage holds it. */
export interface StoredRecord<T> {
  payload: T;
  version: number;
  updatedAt: number;
}

export type WriteResult<T> =
  | { kind: "saved"; stored: StoredRecord<T> }
  /** Storage is ahead of the version this write was based on. */
  | { kind: "stale"; stored: StoredRecord<T> | null }
  | { kind: "error" };

export interface AutosaveAdapter<T> {
  /** Reads the record, or `null` when there is nothing stored yet. */
  read(): Promise<StoredRecord<T> | null>;
  /**
   * Writes `payload` only if storage still holds `baseVersion`. Returning
   * `stale` rather than overwriting is what keeps two overlapping writes —
   * or two tabs — from silently eating each other.
   */
  write(
    payload: T,
    baseVersion: number,
    editedAt: number,
  ): Promise<WriteResult<T>>;
}

export interface AutosaveOptions<T> {
  adapter: AutosaveAdapter<T>;
  /** Quiet time after the last keystroke before writing. */
  delayMs?: number;
  /** Backoff after a failed write; the last entry repeats. */
  retryMs?: readonly number[];
  /** Called when storage holds something newer than what is on screen. */
  onConflict?: (stored: StoredRecord<T>) => void;
}

export interface Autosave<T> {
  /**
   * Reads storage and remembers the version this session is editing from.
   * Rejects when storage could not be read.
   */
  restore(): Promise<StoredRecord<T> | null>;
  /** Queues a write. Debounced, and always with the newest payload. */
  schedule(payload: T, editedAt: number): void;
  /** Writes whatever is pending right now instead of waiting. */
  flush(): Promise<void>;
  /** Clears a failure and tries the pending write immediately. */
  retry(): void;
  /** Flushes, then stops for good. Safe to call more than once. */
  dispose(): Promise<void>;
  getPhase(): AutosavePhase;
  /** Listens for phase changes. Returns an unsubscribe function. */
  subscribe(listener: (phase: AutosavePhase) => void): () => void;
}

const DEFAULT_DELAY_MS = 700;
const DEFAULT_RETRY_MS = [1_000, 3_000, 10_000] as const;

/** A record that keeps losing the race cannot be trusted to keep trying. */
const MAX_STALE_STREAK = 5;

export function createAutosave<T>(options: AutosaveOptions<T>): Autosave<T> {
  const {
    adapter,
    delayMs = DEFAULT_DELAY_MS,
    retryMs = DEFAULT_RETRY_MS,
    onConflict,
  } = options;

  let phase: AutosavePhase = "saved";
  const listeners = new Set<(phase: AutosavePhase) => void>();

  /** The version the on-screen payload was read from or last written as. */
  let baseVersion = 0;
  /** The newest edit that has not reached storage yet. */
  let pending: PendingWrite<T> | null = null;

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let retryIndex = 0;

  let driving = false;
  let drivePromise: Promise<void> = Promise.resolve();

  let readyPromise: Promise<void> | null = null;
  let storedAtRestore: StoredRecord<T> | null = null;

  let closing = false;
  let disposed = false;
  let disposePromise: Promise<void> | null = null;

  const setPhase = (next: AutosavePhase) => {
    if (disposed || phase === next) return;
    phase = next;
    for (const listener of listeners) listener(next);
  };

  const clearDebounce = () => {
    if (debounceTimer === null) return;
    clearTimeout(debounceTimer);
    debounceTimer = null;
  };

  const clearRetry = () => {
    if (retryTimer === null) return;
    clearTimeout(retryTimer);
    retryTimer = null;
  };

  /**
   * Reads once per session. A failed read is forgotten so the next attempt —
   * a retry, a flush, the next keystroke — looks again.
   */
  const ready = (): Promise<void> => {
    if (!readyPromise) {
      readyPromise = adapter.read().then(
        (stored) => {
          storedAtRestore = stored;
          baseVersion = stored?.version ?? 0;
        },
        (error) => {
          readyPromise = null;
          throw error;
        },
      );
    }
    return readyPromise;
  };

  const scheduleRetry = () => {
    if (closing || disposed) return;
    clearRetry();
    const delay = retryMs[Math.min(retryIndex, retryMs.length - 1)] ?? 1_000;
    retryIndex += 1;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void drive();
    }, delay);
  };

  /**
   * Writes the pending payload until storage agrees, then stops.
   *
   * Every iteration reads `pending` afresh, so an edit that lands mid-write
   * is never dropped — it becomes the next thing to write. Payload identity
   * rather than a timestamp decides whether an edit is newer.
   */
  const runLoop = async (): Promise<void> => {
    try {
      await ready();
    } catch {
      setPhase("error");
      scheduleRetry();
      return;
    }

    // A retry that only had to prove storage is reachable again.
    if (!pending) {
      setPhase("saved");
      return;
    }

    let staleStreak = 0;

    while (!disposed && pending) {
      setPhase("saving");

      const attempt: PendingWrite<T> = pending;
      let result: WriteResult<T>;

      try {
        result = await adapter.write(
          attempt.payload,
          baseVersion,
          attempt.editedAt,
        );
      } catch {
        result = { kind: "error" };
      }

      if (disposed) return;

      if (result.kind === "saved") {
        baseVersion = result.stored.version;
        retryIndex = 0;
        staleStreak = 0;
        if (pending !== attempt) continue;
        pending = null;
        setPhase("saved");
        return;
      }

      if (result.kind === "stale") {
        baseVersion = result.stored?.version ?? 0;

        // The record vanished underneath us — write it back.
        if (!result.stored) {
          staleStreak = 0;
          if (pending) continue;
          setPhase("saved");
          return;
        }

        if (++staleStreak > MAX_STALE_STREAK) break;

        if (pending && pending.editedAt >= result.stored.updatedAt) {
          continue;
        }

        // Storage is ahead and holds nothing newer from here: adopt it.
        pending = null;
        setPhase("saved");
        onConflict?.(result.stored);
        return;
      }

      setPhase("error");
      scheduleRetry();
      return;
    }

    if (staleStreak > MAX_STALE_STREAK) {
      setPhase("error");
      scheduleRetry();
    }
  };

  const drive = (): Promise<void> => {
    if (driving) return drivePromise;
    if (disposed) return Promise.resolve();
    driving = true;
    drivePromise = runLoop().finally(() => {
      driving = false;
    });
    return drivePromise;
  };

  const restore = async (): Promise<StoredRecord<T> | null> => {
    await ready();
    return storedAtRestore;
  };

  const schedule = (payload: T, editedAt: number): void => {
    if (disposed || closing) return;

    pending = { payload, editedAt };
    // A fresh edit earns a fresh backoff: the old failure is behind us.
    retryIndex = 0;
    clearRetry();
    clearDebounce();
    setPhase("unsaved");

    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void drive();
    }, delayMs);
  };

  const flush = async (): Promise<void> => {
    if (disposed) return;

    clearDebounce();
    clearRetry();

    try {
      await ready();
    } catch {
      setPhase("error");
      return;
    }

    while (!disposed && (pending || driving)) {
      if (driving) await drivePromise;
      else await drive();
      // A failure leaves the payload pending on purpose; the backoff, not
      // this call, decides when to try again.
      if (phase === "error") return;
    }
  };

  const retry = (): void => {
    if (disposed || closing) return;
    clearRetry();
    clearDebounce();
    retryIndex = 0;
    void drive();
  };

  const dispose = (): Promise<void> => {
    if (disposePromise) return disposePromise;

    disposePromise = (async () => {
      closing = true;
      await flush();
      disposed = true;
      clearDebounce();
      clearRetry();
      listeners.clear();
    })();

    return disposePromise;
  };

  return {
    restore,
    schedule,
    flush,
    retry,
    dispose,
    getPhase: () => phase,
    subscribe(listener) {
      if (disposed) return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
