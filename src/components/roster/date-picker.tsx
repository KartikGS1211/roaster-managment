"use client";

import { cn } from "cn";
import { formatDisplayDate } from "@/lib/dates";
import type { GridDate } from "@/lib/rosters/grid";

/** A strip of the month's days. Sundays and holidays are tinted; days with HARD issues get a red mark. */
export function DatePicker({ dates, value, onChange }: { dates: GridDate[]; value: string | null; onChange: (date: string) => void }) {
  return (
    <div className="overflow-x-auto" role="radiogroup" aria-label="Choose a day">
      <div className="flex min-w-[620px] gap-px">
      {dates.map((d) => {
        const selected = d.date === value;
        const title = [formatDisplayDate(d.date), d.holiday, d.issueCount ? `${d.issueCount} issue(s), ${d.hardCount} HARD` : null]
          .filter(Boolean)
          .join(" · ");
        return (
          <button
            key={d.date}
            type="button"
            role="radio"
            aria-checked={selected}
            title={title}
            onClick={() => onChange(d.date)}
            className={cn(
              "relative min-w-0 flex-1 rounded-[3px] py-0.5 text-center text-xs leading-4 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
              d.isSunday && "bg-rose-50 text-rose-700",
              d.holiday && "bg-sky-100 text-sky-800",
              selected && "bg-foreground text-background hover:bg-foreground",
            )}
          >
            {d.hardCount > 0 && <span className="absolute inset-x-1 top-0 h-0.5 rounded-b bg-red-500" />}
            <span className="block text-[9px] opacity-70">{d.weekdayLetter}</span>
            <span className="block font-medium">{d.day}</span>
          </button>
        );
      })}
      </div>
    </div>
  );
}
