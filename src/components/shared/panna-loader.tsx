import { cn } from "../../lib/utils";

/** How big the mark is: a rail-sized note, a page note, a hero note. */
type PannaLoaderSize = "sm" | "md" | "lg";

interface PannaLoaderProps {
  size?: PannaLoaderSize;
  /** Announced to screen readers while the loader is on screen. */
  label?: string;
  /** Optional visible line under the wordmark, e.g. "Opening document…". */
  caption?: string;
  /** Draws the Panna wordmark beneath the note. */
  showWordmark?: boolean;
  className?: string;
}

const NOTE_BOX: Record<PannaLoaderSize, string> = {
  sm: "size-9 p-2",
  md: "size-16 p-3.5",
  lg: "size-24 p-5",
};

const TAPE: Record<PannaLoaderSize, string> = {
  sm: "-top-1.5 h-3 w-6",
  md: "-top-2 h-4 w-10",
  lg: "-top-2.5 h-5 w-14",
};

const LINE_GAP: Record<PannaLoaderSize, string> = {
  sm: "gap-1",
  md: "gap-1.5",
  lg: "gap-2",
};

const LINE_HEIGHT: Record<PannaLoaderSize, string> = {
  sm: "h-1",
  md: "h-1.5",
  lg: "h-2",
};

/** Three ruled lines, each a little shorter than the one above. */
const LINE_WIDTHS = ["w-full", "w-4/5", "w-3/5"] as const;

/** How long one write-on cycle takes; the CSS keyframes match this. */
const LINE_STAGGER_MS = 160;

/**
 * The Panna loading mark: a small peach sticky note, taped down, with
 * lines being written onto it one after another.
 *
 * Pure markup and CSS — no hooks — so the same component renders in a
 * route's `loading.tsx`, in a client screen, and in offline checks.
 * It only ever announces itself to assistive tech; the note and the
 * wordmark are decorative.
 */
export function PannaLoader({
  size = "md",
  label = "Loading",
  caption,
  showWordmark = false,
  className,
}: PannaLoaderProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn("flex flex-col items-center gap-2.5", className)}
    >
      <span className="sr-only">{label}</span>

      <span
        aria-hidden="true"
        className={cn(
          "panna-loader__note relative flex flex-col justify-center rounded-xl border border-peach-200 bg-peach-50 shadow-soft",
          NOTE_BOX[size],
          LINE_GAP[size],
        )}
      >
        <span
          className={cn(
            "absolute left-1/2 -translate-x-1/2 -rotate-3 rounded-[3px] border border-white/70 bg-white/60 shadow-xs",
            TAPE[size],
          )}
        />
        {LINE_WIDTHS.map((width, index) => (
          <span
            key={width}
            className={cn(
              "panna-loader__line rounded-full bg-peach-300",
              width,
              LINE_HEIGHT[size],
            )}
            style={{ animationDelay: `${index * LINE_STAGGER_MS}ms` }}
          />
        ))}
      </span>

      {showWordmark && (
        <span
          aria-hidden="true"
          className="panna-loader__wordmark text-[17px] font-semibold tracking-tight text-ink"
        >
          Panna
        </span>
      )}

      {caption && (
        <span aria-hidden="true" className="text-xs text-muted">
          {caption}
        </span>
      )}
    </div>
  );
}
