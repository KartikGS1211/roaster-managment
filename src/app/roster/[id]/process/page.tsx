import Link from "next/link";
import { Suspense } from "react";
import { CALENDAR_TYPE_LABELS } from "@/components/admin/labels";
import { ProcessDays } from "@/components/roster/process-days";
import { SubjectPicker } from "@/components/roster/subject-picker";
import { StaffingBadge } from "@/components/staffing-badge";
import { Badge } from "@/components/ui/badge";
import { dateColumns } from "@/lib/rosters/grid";
import { chooseId, getRosterView, viewIndex } from "@/lib/rosters/view-data";
import { processCoverage, processSummary } from "@/lib/rosters/views";
import { processLabel } from "@/lib/validator/messages";

export default function ProcessPage(props: PageProps<"/roster/[id]/process">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading process…</p>}>
      <ProcessViewPage {...props} />
    </Suspense>
  );
}

async function ProcessViewPage({ params, searchParams }: PageProps<"/roster/[id]/process">) {
  const result = await getRosterView((await params).id);
  if (!("view" in result)) return null;
  const { view } = result;
  const ix = viewIndex(view);

  const options = view.input.processes
    .map((p) => ({ value: p.id, label: processLabel(ix.brand(p.brandId)?.name ?? "?", p.name) }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const processId = chooseId(options.map((o) => o.value), (await searchParams).process);
  const summary = processId ? processSummary(ix, processId) : null;
  if (!summary) return <p className="text-sm text-muted-foreground">No processes for active brands.</p>;

  const coverage = processCoverage(ix, summary.id);
  const issues = view.issues.filter((i) => i.processId === summary.id);
  const issuesByDate: Record<string, string[]> = {};
  for (const i of issues) if (i.date) (issuesByDate[i.date] ??= []).push(i.message);
  const count = (state: string) => coverage.filter((c) => c.state === state).length;
  const rosterId = view.roster.id;

  return (
    <div className="space-y-4">
      <SubjectPicker param="process" label="Process" value={summary.id} options={options} />

      <section className="flex flex-wrap items-start gap-x-8 gap-y-2 text-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold">{processLabel(summary.brandName, summary.name)}</span>
            <Badge variant="outline">{CALENDAR_TYPE_LABELS[summary.calendarType]}</Badge>
          </div>
          <div className="text-muted-foreground">Default minimum staff: {summary.minStaffDefault}</div>
        </div>
        <div className="space-y-1">
          {summary.assignees.map((a) => (
            <div key={a.employeeId}>
              <Link href={`/roster/${rosterId}/employee?employee=${a.employeeId}`} className="font-medium hover:underline">
                {a.name}
              </Link>
              <span className="text-muted-foreground">
                {" "}· {a.role === "BACKUP" ? "Backup" : "Primary"} · {a.allocationPercent}%
              </span>
            </div>
          ))}
          <StaffingBadge count={summary.assignees.length} />
        </div>
        <div className="text-muted-foreground">
          <div>
            <span className="font-semibold text-red-600">{count("GAP")}</span> gap days ·{" "}
            <span className="font-semibold text-amber-700">{count("AT_MIN")}</span> at minimum ·{" "}
            <span className="font-semibold text-emerald-700">{count("SPARE")}</span> with spare ·{" "}
            <span className="font-semibold">{count("CLOSED")}</span> closed
          </div>
        </div>
      </section>

      <ProcessDays
        key={summary.id}
        rosterId={rosterId}
        coverage={coverage}
        dates={dateColumns(view.roster.month, view.input.holidays, issues)}
        issuesByDate={issuesByDate}
      />
    </div>
  );
}
