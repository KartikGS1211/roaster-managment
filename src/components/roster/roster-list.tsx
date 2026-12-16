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
      <div className="rounded-lg border">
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
