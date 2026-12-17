import { cn } from "cn";
import type { HTMLAttributes } from "react";
import type { EntryStatus } from "@/lib/types";
import { STATUS_STYLES } from "./status-styles";

type Props = HTMLAttributes<HTMLDivElement> & {
  status: EntryStatus | null;
  isManual?: boolean;
  /** sm: dense grid cell, code only ("WO"). md: calendar, full label ("Weekly off"). */
  size?: "sm" | "md";
};

/** A colour-coded roster status, with a dot when the cell was edited by hand. */
export function StatusCell({ status, isManual, size = "sm", className, ...rest }: Props) {
  const style = status ? STATUS_STYLES[status] : null;
  return (
    <div
      {...rest}
      className={cn(
        "relative flex items-center justify-center rounded-sm font-semibold",
        size === "sm" ? "h-7 min-h-7 min-w-7 text-[10px]" : "h-7 min-h-7 overflow-hidden px-1.5 text-[11px] whitespace-nowrap",
        style?.className ?? "bg-muted text-muted-foreground",
        className,
      )}
    >
      {size === "md" ? <span className="min-w-0 truncate">{style?.label ?? "No entry"}</span> : (style?.code ?? "–")}
      {isManual && <span title="Edited by hand" className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-violet-600" />}
    </div>
  );
}
