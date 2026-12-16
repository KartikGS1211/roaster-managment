import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { RosterGrid } from "@/components/roster/roster-grid";
import { RosterLegend } from "@/components/roster/roster-legend";
import { IssueCount, RosterStatusBadge } from "@/components/roster/roster-status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { formatMonth } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { loadRosterGrid } from "@/lib/rosters/grid-data";

export default function RosterPage({ params }: PageProps<"/roster/[id]">) {
  return (
    <div className="space-y-4">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Dashboard
      </Link>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading roster…</p>}>
        <RosterView params={params} />
      </Suspense>
    </div>
  );
}

async function RosterView({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;

  let view;
  try {
    view = await loadRosterGrid(prisma, id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    if (error instanceof AppError) {
      return (
        <Alert variant="destructive">
          <AlertTitle>This roster can&apos;t be shown</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      );
    }
    throw error;
  }

  const { roster, grid, counts } = view;
  return (
    <>
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{formatMonth(roster.month)}</h1>
        <span className="text-lg text-muted-foreground">v{roster.version}</span>
        <RosterStatusBadge status={roster.status} />
        <span className="flex items-center gap-2 text-sm">
          <IssueCount count={counts.hard} severity="HARD" />
          <IssueCount count={counts.soft} severity="SOFT" />
        </span>
      </header>
      <RosterLegend />
      <RosterGrid grid={grid} />
    </>
  );
}
