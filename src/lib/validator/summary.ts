// PURE: counts for a roster and its issues, for API responses and dashboards.

import type { EntryStatus, Issue, IssueType, RosterEntry } from "../types";

export type RosterSummary = {
  employees: number;
  entries: number;
  entriesByStatus: Partial<Record<EntryStatus, number>>;
  issues: {
    total: number;
    hard: number;
    soft: number;
    byType: Partial<Record<IssueType, number>>;
  };
};

export function summarizeRoster(entries: RosterEntry[], issues: Issue[]): RosterSummary {
  const entriesByStatus: Partial<Record<EntryStatus, number>> = {};
  for (const e of entries) entriesByStatus[e.status] = (entriesByStatus[e.status] ?? 0) + 1;

  const byType: Partial<Record<IssueType, number>> = {};
  for (const i of issues) byType[i.type] = (byType[i.type] ?? 0) + 1;
  const hard = issues.filter((i) => i.severity === "HARD").length;

  return {
    employees: new Set(entries.map((e) => e.employeeId)).size,
    entries: entries.length,
    entriesByStatus,
    issues: { total: issues.length, hard, soft: issues.length - hard, byType },
  };
}
