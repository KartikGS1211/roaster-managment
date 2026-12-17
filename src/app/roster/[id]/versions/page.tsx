import Link from "next/link";
import { Suspense } from "react";
import { IssueCount, RosterStatusBadge } from "@/components/roster/roster-status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DISPLAY_TIME_ZONE } from "@/lib/config";
import { formatMonth } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { listRostersWithIssueCounts } from "@/lib/rosters/queries";
import { getRosterView } from "@/lib/rosters/view-data";

const when = (d: Date) =>
  d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: DISPLAY_TIME_ZONE });

export default function VersionsPage({ params }: PageProps<"/roster/[id]/versions">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading versions…</p>}>
      <Versions params={params} />
    </Suspense>
  );
}

async function Versions({ params }: { params: Promise<{ id: string }> }) {
  const result = await getRosterView((await params).id);
  if (!("view" in result)) return null; // the layout explains what went wrong
  const current = result.view.roster;
  const versions = await listRostersWithIssueCounts(prisma, { month: current.month, limit: 500 });

  return (
    <section className="space-y-2">
      <p className="text-sm text-muted-foreground">
        Every saved version of {formatMonth(current.month)}, newest first. Issue counts are re-checked against today&apos;s data.
      </p>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Version</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>HARD issues</TableHead>
              <TableHead>SOFT issues</TableHead>
              <TableHead>Created</TableHead>
              <TableHead>Published</TableHead>
              <TableHead>
                <span className="sr-only">Open</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {versions.map((v) => {
              const isCurrent = v.id === current.id;
              return (
                <TableRow key={v.id} aria-current={isCurrent ? "page" : undefined} className={isCurrent ? "bg-muted/50" : undefined}>
                  <TableCell className="font-medium">v{v.version}</TableCell>
                  <TableCell>
                    <RosterStatusBadge status={v.status} />
                  </TableCell>
                  <TableCell title={v.error ?? undefined}>
                    <IssueCount count={v.hard} severity="HARD" />
                  </TableCell>
                  <TableCell>
                    <IssueCount count={v.soft} severity="SOFT" />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{when(v.createdAt)}</TableCell>
                  <TableCell className="max-w-72 text-sm text-muted-foreground">
                    {v.publishedAt ? (
                      <>
                        {when(v.publishedAt)}
                        {v.publishedHardIssues ? ` · ${v.publishedHardIssues} known HARD issue(s)` : ""}
                        {v.publishNote && <span className="block truncate" title={v.publishNote}>&ldquo;{v.publishNote}&rdquo;</span>}
                      </>
                    ) : (
                      "–"
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {isCurrent ? (
                      <span className="text-sm text-muted-foreground">Viewing</span>
                    ) : (
                      <Link href={`/roster/${v.id}`} className="text-sm underline underline-offset-4" aria-label={`Open version ${v.version}`}>
                        Open
                      </Link>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
