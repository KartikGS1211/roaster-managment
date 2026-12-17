import { ArrowLeft, Lock } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeleteDraftButton } from "@/components/roster/delete-draft-dialogs";
import { RosterActions } from "@/components/roster/roster-actions";
import { RosterTabs } from "@/components/roster/roster-tabs";
import { IssueCount, RosterStatusBadge } from "@/components/roster/roster-status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { DISPLAY_TIME_ZONE } from "@/lib/config";
import { formatMonth } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { getRosterView } from "@/lib/rosters/view-data";

export default function RosterLayout({ children, params }: LayoutProps<"/roster/[id]">) {
  return (
    <div className="space-y-4">
      <Link href="/" className="inline-flex min-h-10 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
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
  const { roster, counts, issues } = result.view;
  const label = `${formatMonth(roster.month)} v${roster.version}`;
  const newest = await prisma.roster.findFirst({
    where: { month: roster.month },
    orderBy: { version: "desc" },
    select: { id: true, version: true },
  });
  return (
    <div className="space-y-3">
      <header className="flex flex-wrap items-center gap-2 sm:gap-3">
        <h1 className="min-w-0 text-2xl font-semibold tracking-tight">{formatMonth(roster.month)}</h1>
        <span className="text-lg text-muted-foreground">v{roster.version}</span>
        <RosterStatusBadge status={roster.status} />
        <span className="flex items-center gap-2 text-sm">
          <IssueCount count={counts.hard} severity="HARD" />
          <IssueCount count={counts.soft} severity="SOFT" />
        </span>
        <span className="flex w-full flex-wrap items-center gap-2 lg:ml-auto lg:w-auto">
          <RosterActions
            rosterId={roster.id}
            label={label}
            status={roster.status}
            hardIssues={issues.filter((i) => i.severity === "HARD").map((i) => ({ id: i.id, message: i.message }))}
          />
          {roster.status === "DRAFT" && <DeleteDraftButton rosterId={roster.id} label={label} redirectTo="/" />}
        </span>
      </header>
      {newest && newest.id !== roster.id && (
        <p className="text-sm text-muted-foreground">
          You are viewing an older version.{" "}
          <Link href={`/roster/${newest.id}`} className="underline underline-offset-4">
            Open the newest, v{newest.version}
          </Link>{" "}
          or see all in the Versions tab.
        </p>
      )}
      {roster.status === "PUBLISHED" && (
        <Alert>
          <Lock />
          <AlertTitle>
            Published{roster.publishedAt ? ` on ${publishedOn(roster.publishedAt)}` : ""} · read-only
          </AlertTitle>
          <AlertDescription>
            {roster.publishedHardIssues ? (
              <p>
                Published with {roster.publishedHardIssues} known HARD issue(s). Note: &ldquo;{roster.publishNote}&rdquo;
              </p>
            ) : roster.publishNote ? (
              <p>Note: &ldquo;{roster.publishNote}&rdquo;</p>
            ) : null}
            <p>To change it, use &ldquo;Reopen as draft&rdquo;.</p>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

const publishedOn = (d: Date) =>
  d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: DISPLAY_TIME_ZONE });
