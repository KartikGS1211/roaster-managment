"use client";

import { cn } from "cn";
import { formatDisplayDate } from "@/lib/dates";
import type { CoverageState } from "@/lib/rosters/views";

export const COVERAGE_STYLES: Record<CoverageState, { label: string; className: string }> = {
  SPARE: { label: "Covered, with spare", className: "bg-emerald-500" },
  AT_MIN: { label: "Exactly at minimum", className: "bg-amber-400" },
  GAP: { label: "Gap: fewer working than required", className: "bg-red-500" },
  CLOSED: { label: "Closed", className: "bg-zinc-200" },
};

export type CoverageDay = { date: string; state: CoverageState; required: number; working: number };

/** One coloured segment per day. Segments are equal width, so a DatePicker above lines up with them. */
export function CoverageBar(props: { days: CoverageDay[]; selected?: string | null; onSelect?: (date: string) => void; label: string }) {
  return (
    <div className="overflow-x-auto" role="group" aria-label={`Daily coverage: ${props.label}`}>
      <div className="flex min-w-[620px] gap-px">
      {props.days.map((d) => {
        const text = `${formatDisplayDate(d.date)}: ${d.state === "CLOSED" ? "closed" : `${d.working} working of ${d.required} required`}`;
        return (
          <button
            key={d.date}
            type="button"
            title={text}
            aria-label={text}
            aria-pressed={props.selected === d.date}
            onClick={() => props.onSelect?.(d.date)}
            className={cn(
              "h-6 min-w-0 flex-1 rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
              COVERAGE_STYLES[d.state].className,
              props.selected === d.date && "ring-2 ring-foreground ring-offset-1",
            )}
          />
        );
      })}
      </div>
    </div>
  );
}

export function CoverageLegend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {Object.values(COVERAGE_STYLES).map((s) => (
        <span key={s.label} className="flex items-center gap-1.5">
          <span className={cn("h-3 w-5 rounded-sm", s.className)} /> {s.label}
        </span>
      ))}
    </div>
  );
}
