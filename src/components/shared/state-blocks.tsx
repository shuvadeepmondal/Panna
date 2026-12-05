import type { ReactNode } from "react";
import { CircleAlert, RotateCcw, type LucideIcon } from "lucide-react";

interface EmptyStateProps {
  /** Omitted when `visual` supplies the artwork instead. */
  icon?: LucideIcon;
  title: string;
  description: string;
  /** Replaces the icon tile — a doodle, illustration, or nothing. */
  visual?: ReactNode;
  action?: ReactNode;
}

/**
 * The one empty state: a soft tile, a friendly heading, one line of
 * guidance and a single way forward. Every screen composes it the same
 * way so the rhythm never drifts.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  visual,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex animate-rise flex-col items-center gap-4 px-4 py-10 text-center sm:py-14">
      {visual ??
        (Icon && (
          <span
            aria-hidden="true"
            className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary-ink"
          >
            <Icon size={22} />
          </span>
        ))}

      <div className="flex flex-col gap-2">
        <h2 className="text-base font-semibold tracking-tight text-ink sm:text-lg">
          {title}
        </h2>
        <p className="mx-auto max-w-sm text-sm leading-6 text-muted">
          {description}
        </p>
      </div>

      {action}
    </div>
  );
}

interface ErrorStateProps {
  title: string;
  description: string;
  onRetry?: () => void;
  retryLabel?: string;
}

/**
 * The one error state: a danger tile, honest copy and a retry. It never
 * blames the user and never claims anything was lost.
 */
export function ErrorState({
  title,
  description,
  onRetry,
  retryLabel = "Retry",
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex animate-rise flex-col items-center gap-4 px-4 py-10 text-center sm:py-14"
    >
      <span
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-2xl bg-danger-softer text-danger"
      >
        <CircleAlert size={22} />
      </span>

      <div className="flex flex-col gap-2">
        <h2 className="text-base font-semibold tracking-tight text-ink sm:text-lg">
          {title}
        </h2>
        <p className="mx-auto max-w-sm text-sm leading-6 text-muted">
          {description}
        </p>
      </div>

      {onRetry && (
        <button type="button" className="btn btn-soft" onClick={onRetry}>
          <RotateCcw size={16} />
          {retryLabel}
        </button>
      )}
    </div>
  );
}
