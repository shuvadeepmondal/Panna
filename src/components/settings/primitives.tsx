"use client";

import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

/**
 * One preference on a settings card: label and hint on the left, the
 * control on the right on desktop, stacked on phones. Every row is a
 * real control — nothing here is decorative.
 */
export function SettingRow({
  label,
  description,
  children,
  htmlFor,
  stacked = false,
}: {
  label: string;
  description?: string;
  children: ReactNode;
  htmlFor?: string;
  /** Stack the control under the label (phones use this by default). */
  stacked?: boolean;
}) {
  const id = htmlFor ?? undefined;
  return (
    <div
      className={cn(
        "flex gap-4 border-t border-line px-4 py-4 first:border-t-0 sm:px-5",
        stacked ? "flex-col" : "flex-col sm:flex-row sm:items-center sm:justify-between",
      )}
    >
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="block text-sm font-semibold text-ink"
        >
          {label}
        </label>
        {description && (
          <p className="mt-1 text-xs leading-5 text-muted">{description}</p>
        )}
      </div>
      <div
        className={cn(
          "shrink-0",
          stacked ? "w-full" : "sm:shrink-0",
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** A titled card that holds a run of setting rows. */
export function SettingsSection({
  title,
  description,
  children,
  icon,
  footer,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  icon?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="card overflow-hidden"
    >
      <header className="flex items-start gap-3 border-b border-line bg-surface-sunken/60 px-4 py-3.5 sm:px-5">
        {icon && (
          <span
            aria-hidden="true"
            className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-primary-strong shadow-xs"
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-sm font-bold tracking-tight text-ink">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-xs leading-5 text-muted">
              {description}
            </p>
          )}
        </div>
      </header>
      <div>{children}</div>
      {footer && (
        <footer className="border-t border-line px-4 py-3 text-xs leading-5 text-subtle sm:px-5">
          {footer}
        </footer>
      )}
    </section>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/**
 * A one-of choice rendered as a segmented pill group. Real radio
 * semantics: arrow keys move, the checked option carries `aria-checked`.
 */
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-surface-sunken p-1"
    >
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
                return;
              }
              event.preventDefault();
              const index = options.findIndex((item) => item.value === value);
              const delta = event.key === "ArrowRight" ? 1 : -1;
              const next =
                options[(index + delta + options.length) % options.length];
              onChange(next.value);
            }}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ease-soft",
              checked
                ? "bg-surface text-ink shadow-xs"
                : "text-muted hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * An on/off preference. A real switch: `role="switch"`, keyboard
 * operable, and the knob travels so the state is visible without color.
 */
export function Toggle({
  checked,
  onChange,
  label,
  describedBy,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  describedBy?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-200 ease-soft",
        checked
          ? "border-transparent bg-primary"
          : "border-line-strong bg-surface-sunken",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "ml-0.5 size-5 rounded-full bg-surface shadow-sm transition-transform duration-200 ease-soft",
          checked && "translate-x-5",
        )}
      />
    </button>
  );
}

/** Accent colour swatch for the appearance picker. */
export function AccentSwatch({
  selected,
  onSelect,
  swatchClassName,
  label,
}: {
  selected: boolean;
  onSelect: () => void;
  swatchClassName: string;
  label: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onClick={onSelect}
      className={cn(
        "size-9 rounded-full border-2 transition-transform duration-150 ease-soft",
        swatchClassName,
        selected
          ? "scale-110 border-ink-900/40 ring-2 ring-ink-900/15 ring-offset-2 ring-offset-surface"
          : "border-white/70 hover:scale-105",
      )}
    />
  );
}
