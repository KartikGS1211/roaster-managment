"use client";

// The top backups for one coverage issue, each with its reasons and an "Assign backup" button.

import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Issue } from "@/lib/types";

type Props = {
  issue: Issue;
  names: Record<string, string>;
  /** Absent when the roster cannot be edited (published). */
  onAssign?: (issue: Issue, employeeId: string) => void;
  busy: boolean;
};

export function BackupSuggestions({ issue, names, onAssign, busy }: Props) {
  if (issue.suggestions.length === 0) return null;
  const backups = issue.suggestions.filter((s) => s.action === "ASSIGN_BACKUP" && s.employeeId);
  if (backups.length === 0) {
    return <p className="rounded-md bg-amber-50 px-2.5 py-2 text-xs text-amber-900">{issue.suggestions[0].message}</p>;
  }

  return (
    <div className="space-y-1.5 rounded-md bg-muted/50 p-2">
      <p className="text-xs font-medium">Suggested backups</p>
      <ol className="space-y-1.5">
        {backups.map((s, i) => {
          const name = names[s.employeeId!] ?? "Unknown";
          return (
            <li key={s.employeeId} className="flex flex-col gap-2 rounded-md bg-background p-2 ring-1 ring-foreground/5 sm:flex-row sm:items-start">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{name}</p>
                <p className="text-xs text-muted-foreground">{(s.reasons ?? [s.message]).join(" ")}</p>
              </div>
              {onAssign && (
                <Button size="xs" className="min-h-10 w-full sm:min-h-0 sm:w-auto" onClick={() => onAssign(issue, s.employeeId!)} disabled={busy} aria-label={`Assign ${name} as backup`}>
                  <UserPlus /> Assign backup
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
