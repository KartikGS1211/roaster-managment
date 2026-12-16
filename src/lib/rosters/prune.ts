// Which draft rosters "Delete all drafts except the latest" removes. Pure: rosters in, ids out.

export type RosterVersion = { id: string; month: string; version: number; status: "DRAFT" | "PUBLISHED" };

/**
 * For each month, every DRAFT except the newest draft of that month. Published rosters are never
 * returned, and a month's only draft is always kept. Sorted by month, then version.
 */
export function draftsToPrune<R extends RosterVersion>(rosters: R[]): R[] {
  const latestDraft = new Map<string, number>();
  for (const r of rosters) {
    if (r.status !== "DRAFT") continue;
    latestDraft.set(r.month, Math.max(latestDraft.get(r.month) ?? -Infinity, r.version));
  }
  return rosters
    .filter((r) => r.status === "DRAFT" && r.version < latestDraft.get(r.month)!)
    .sort((a, b) => a.month.localeCompare(b.month) || a.version - b.version);
}
