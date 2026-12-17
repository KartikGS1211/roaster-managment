import Link from "next/link";
import { DISPLAY_TIME_ZONE } from "@/lib/config";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMonth } from "@/lib/dates";
import { buttonVariants } from "@/components/ui/button";
import type { RosterListItem } from "@/lib/rosters/queries";
import {
  DeleteDraftButton,
  PruneDraftsButton,
  type PrunableDraft,
} from "./delete-draft-dialogs";
import { IssueCount, RosterStatusBadge } from "./roster-status-badge";

const created = (d: Date) =>
  d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: DISPLAY_TIME_ZONE,
  });

/** prunable: the drafts "Delete all drafts except the latest" removes (across all rosters, not just those listed). */
export function RosterList({
  rosters,
  prunable,
}: {
  rosters: RosterListItem[];
  prunable: PrunableDraft[];
}) {
  if (rosters.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No rosters yet. Generate one above.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <PruneDraftsButton drafts={prunable} />
      </div>
      <div className="space-y-3 md:hidden">
        {rosters.map((r) => (
          <article key={r.id} className="space-y-3 rounded-lg border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><Link href={`/roster/${r.id}`} className="font-medium underline-offset-4 hover:underline">{formatMonth(r.month)} · v{r.version}</Link><RosterStatusBadge status={r.status} /></div>
            <div className="flex flex-wrap gap-2" title={r.error ?? undefined}><IssueCount count={r.hard} severity="HARD" /><IssueCount count={r.soft} severity="SOFT" /></div>
            <p className="text-xs text-muted-foreground">Created {created(r.createdAt)}</p>
            <div className="flex flex-wrap gap-2"><Link href={`/roster/${r.id}`} className={buttonVariants({ className: "min-h-10 flex-1" })}>View</Link>{r.status === "DRAFT" && <DeleteDraftButton rosterId={r.id} label={`${formatMonth(r.month)} v${r.version}`} compact />}</div>
          </article>
        ))}
      </div>
      <div className="hidden overflow-x-auto rounded-lg border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>HARD issues</TableHead>
              <TableHead>SOFT issues</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rosters.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">
                  <Link
                    href={`/roster/${r.id}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {formatMonth(r.month)}
                  </Link>
                </TableCell>
                <TableCell>v{r.version}</TableCell>
                <TableCell>
                  <RosterStatusBadge status={r.status} />
                </TableCell>
                <TableCell title={r.error ?? undefined}>
                  <IssueCount count={r.hard} severity="HARD" />
                </TableCell>
                <TableCell>
                  <IssueCount count={r.soft} severity="SOFT" />
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {created(r.createdAt)}
                </TableCell>
                <TableCell>
                  {r.status === "DRAFT" && (
                    <DeleteDraftButton
                      rosterId={r.id}
                      label={`${formatMonth(r.month)} v${r.version}`}
                      compact
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
