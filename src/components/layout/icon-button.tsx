import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

/** Square, borderless icon control used in panel headers. */
export function IconButton({
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "btn btn-ghost size-9 shrink-0 rounded-xl p-0 text-ink-500 hover:text-ink-800",
        className,
      )}
      {...props}
    />
  );
}
