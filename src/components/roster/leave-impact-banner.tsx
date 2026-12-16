"use client";

// After "Add leave": what it did, brand by brand, and each new HARD issue with its backups.
// An issue that has since been fixed (e.g. a backup was assigned) turns green.

import { cn } from "cn";
import { CalendarSync, CheckCircle2, LocateFixed, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDisplayDate } from "@/lib/dates";
import type { LeaveImpact } from "@/lib/rosters/leave-impact";
import type { Issue } from "@/lib/types";
import { BackupSuggestions } from "./backup-suggestions";

type Props = {
  impact: LeaveImpact;
  /** The current issues: a new issue missing from here has been fixed. */
  issues: Issue[];
  weeks: { from: string; to: string }[];
  names: Record<string, string>;
  processLabels: Record<string, string>;
  busy: boolean;
  onShow: (issue: Issue) => void;
  onAssign?: (issue: Issue, employeeId: string) => void;
  onRegenerate?: () => void;
  onDismiss: () => void;
};

export function LeaveImpactBanner({ impact, issues, weeks, names, processLabels, busy, onShow, onAssign, onRegenerate, onDismiss }: Props) {
  const current = new Map(issues.map((i) => [i.id, i]));
  const open = impact.newHard.filter((i) => current.has(i.id)).length;
  const tone = impact.newHard.length === 0 ? "ok" : open === 0 ? "fixed" : "bad";

  return (
    <section
      aria-label="Leave impact"
      className={cn(
        "space-y-3 rounded-lg border p-4",
        tone === "bad" ? "border-red-200 bg-red-50/60" : "border-emerald-200 bg-emerald-50/60",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className={cn("font-medium", tone === "bad" ? "text-red-800" : "text-emerald-800")}>{impact.headline}</p>
          {impact.newHard.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {open === 0 ? "All of them are fixed now." : `${open} still open, ${impact.newHard.length - open} fixed.`}
            </p>
          )}
        </div>
        {onRegenerate && weeks.length > 0 && (
          <Button variant="outline" size="sm" onClick={onRegenerate} disabled={busy}>
            <CalendarSync /> Regenerate affected week only
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" onClick={onDismiss} aria-label="Dismiss leave impact">
          <X />
        </Button>
      </div>

      {impact.brands.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Coverage when the leave was added:</p>
          {impact.brands.map((b) => (
            <div key={b.brandId} className="rounded-md bg-background p-2.5 text-sm ring-1 ring-foreground/5">
              <p className="font-medium">
                {b.brandName}
                <span className="font-normal text-muted-foreground"> · {b.processes.map((p) => p.name).join(", ")}</span>
              </p>
              <ul className="mt-1 space-y-0.5">
                {b.lines.map((line) => (
                  <li key={line.text} className={line.ok ? "text-emerald-800" : "text-red-800"}>
                    {line.text.replace(`${b.brandName}: `, "")}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {impact.newHard.length > 0 && (
        <ul className="space-y-2">
          {impact.newHard.map((i) => {
            const live = current.get(i.id);
            return (
              <li
                key={i.id}
                className={cn("space-y-2 rounded-md border bg-background p-2.5", live ? "border-red-300" : "border-emerald-300 bg-emerald-50")}
              >
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {live ? (
                    <span className="rounded bg-red-600 px-1.5 text-xs font-semibold text-white">HARD</span>
                  ) : (
                    <CheckCircle2 className="size-4 text-emerald-600" aria-label="Fixed" />
                  )}
                  <span className={cn("min-w-0 flex-1", !live && "text-emerald-900")}>
                    {live ? i.message : `Fixed: ${processLabels[i.processId ?? ""] ?? "coverage"} on ${i.date ? formatDisplayDate(i.date) : "that day"} is covered now.`}
                  </span>
                  {live && (
                    <Button variant="outline" size="xs" onClick={() => onShow(live)}>
                      <LocateFixed /> Show in grid
                    </Button>
                  )}
                </div>
                {live && <BackupSuggestions issue={live} names={names} onAssign={onAssign} busy={busy} />}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
