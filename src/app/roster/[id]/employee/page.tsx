import Link from "next/link";
import { Suspense } from "react";
import { CALENDAR_TYPE_LABELS, LEAVE_TYPE_LABELS, withYear } from "@/components/admin/labels";
import { EmployeeCalendar } from "@/components/roster/employee-calendar";
import { RosterLegend } from "@/components/roster/roster-legend";
import { STATUS_STYLES } from "@/components/roster/status-styles";
import { SubjectPicker } from "@/components/roster/subject-picker";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDisplayDate } from "@/lib/dates";
import { ENTRY_STATUSES } from "@/lib/types";
import { chooseId, getRosterView, viewIndex } from "@/lib/rosters/view-data";
import { employeeMonth } from "@/lib/rosters/views";

export default function EmployeePage(props: PageProps<"/roster/[id]/employee">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading employee…</p>}>
      <EmployeeView {...props} />
    </Suspense>
  );
}

async function EmployeeView({ params, searchParams }: PageProps<"/roster/[id]/employee">) {
  const result = await getRosterView((await params).id);
  if (!("view" in result)) return null;
  const { view } = result;

  const employeeId = chooseId(view.employees.map((e) => e.id), (await searchParams).employee);
  const employee = view.employees.find((e) => e.id === employeeId);
  if (!employee) return <p className="text-sm text-muted-foreground">Nobody is on this roster.</p>;

  const month = employeeMonth(viewIndex(view), employee.id);
  const pod = view.pods.find((p) => p.id === employee.podId);
  const rosterId = view.roster.id;

  return (
    <div className="space-y-4">
      <SubjectPicker
        param="employee"
        label="Employee"
        value={employee.id}
        options={view.employees.map((e) => ({ value: e.id, label: e.name }))}
      />

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">{pod?.name}</span>
        {pod?.leadEmployeeId === employee.id && <Badge>Pod lead</Badge>}
        {ENTRY_STATUSES.filter((s) => month.totals[s]).map((status) => (
          <Badge key={status} variant="outline" className={STATUS_STYLES[status].className}>
            {STATUS_STYLES[status].label}: {month.totals[status]}
          </Badge>
        ))}
        <Badge variant="outline" className="bg-violet-100 text-violet-800">
          Comp-off credits earned: {month.compOffCredits.length}
        </Badge>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-2">
          <RosterLegend />
          <EmployeeCalendar weeks={month.weeks} />
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Brands and processes</CardTitle>
            </CardHeader>
            <CardContent>
              {month.assignments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No assignments.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {month.assignments.map((a) => (
                    <li key={a.processId}>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link href={`/roster/${rosterId}/brand?brand=${a.brandId}`} className="font-medium hover:underline">
                          {a.brandName}
                        </Link>
                        <Link href={`/roster/${rosterId}/process?process=${a.processId}`} className="hover:underline">
                          ({a.processName})
                        </Link>
                        {a.soleResource && <Badge variant="secondary">Sole resource</Badge>}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {a.role === "BACKUP" ? "Backup" : "Primary"} · {a.allocationPercent}% · {CALENDAR_TYPE_LABELS[a.calendarType]}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Approved leave</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              {month.leaves.length === 0 ? (
                <p className="text-muted-foreground">None this month.</p>
              ) : (
                <ul className="space-y-1">
                  {month.leaves.map((l) => (
                    <li key={l.id}>
                      {LEAVE_TYPE_LABELS[l.type]}: {withYear(l.fromDate)}
                      {l.toDate !== l.fromDate && ` – ${withYear(l.toDate)}`}
                      {l.note && <span className="text-muted-foreground"> · {l.note}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Comp-off credits</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              {month.compOffCredits.length === 0 ? (
                <p className="text-muted-foreground">None earned this month.</p>
              ) : (
                <ul className="space-y-1">
                  {month.compOffCredits.map((c) => (
                    <li key={c.date}>
                      {formatDisplayDate(c.date)} <span className="text-muted-foreground">· worked a {c.reason === "HOLIDAY" ? "public holiday" : "Sunday"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
