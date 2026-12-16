import type { EntryStatus } from "@/lib/types";

/** Colour, short code and label for each roster cell status. */
export const STATUS_STYLES: Record<EntryStatus, { code: string; label: string; className: string }> = {
  WORKING: { code: "W", label: "Working", className: "bg-emerald-100 text-emerald-800" },
  WEEKLY_OFF: { code: "WO", label: "Weekly off", className: "bg-zinc-200 text-zinc-600" },
  HOLIDAY: { code: "H", label: "Holiday", className: "bg-sky-100 text-sky-800" },
  LEAVE: { code: "L", label: "Leave", className: "bg-orange-200 text-orange-900" },
  COMP_OFF: { code: "CO", label: "Comp-off", className: "bg-amber-100 text-amber-800" },
};
