import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeleteDraftButton } from "@/components/roster/delete-draft-dialogs";
import { RosterTabs } from "@/components/roster/roster-tabs";
import { IssueCount, RosterStatusBadge } from "@/components/roster/roster-status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { formatMonth } from "@/lib/dates";
import { getRosterView } from "@/lib/rosters/view-data";

export default function RosterLayout({ children, params }: LayoutProps<"/roster/[id]">) {
  return (
    <div className="space-y-4">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Dashboard
      </Link>
      <Suspense fallback={<p className="h-8 text-sm text-muted-foreground">Loading roster…</p>}>
        <RosterHeader params={params} />
      </Suspense>
      {/* The tabs read the roster id from the URL, which is only known at request time. */}
      <Suspense fallback={<div className="h-[41px] border-b" />}>
        <RosterTabs />
      </Suspense>
      {children}
    </div>
  );
}

async function RosterHeader({ params }: { params: Promise<{ id: string }> }) {
  const result = await getRosterView((await params).id);
  if ("notFound" in result) notFound();
  if ("error" in result) {
    return (
      <Alert variant="destructive">
        <AlertTitle>This roster can&apos;t be shown</AlertTitle>
        <AlertDescription>{result.error}</AlertDescription>
      </Alert>
    );
  }
  const { roster, counts } = result.view;
  return (
    <header className="flex flex-wrap items-center gap-3">
      <h1 className="text-2xl font-semibold tracking-tight">{formatMonth(roster.month)}</h1>
      <span className="text-lg text-muted-foreground">v{roster.version}</span>
      <RosterStatusBadge status={roster.status} />
      <span className="flex items-center gap-2 text-sm">
        <IssueCount count={counts.hard} severity="HARD" />
        <IssueCount count={counts.soft} severity="SOFT" />
      </span>
      {roster.status === "DRAFT" && (
        <span className="ml-auto">
          <DeleteDraftButton rosterId={roster.id} label={`${formatMonth(roster.month)} v${roster.version}`} redirectTo="/" />
        </span>
      )}
    </header>
  );
}
