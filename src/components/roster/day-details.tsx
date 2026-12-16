import { cn } from "cn";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DayCoverage } from "@/lib/rosters/views";
import { COVERAGE_STYLES } from "./coverage-bar";
import { StatusCell } from "./status-cell";
import { withYear } from "@/components/admin/labels";

type Row = { label: string; day: DayCoverage };

/** Who is working and who is off (and why) on one day, for one or more processes. */
export function DayDetails({ rosterId, date, holiday, rows }: { rosterId: string; date: string; holiday: string | null; rows: Row[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {withYear(date)}
          {holiday && <span className="ml-2 text-sm font-normal text-sky-700">{holiday}</span>}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        {rows.map(({ label, day }) => (
          <div key={label} className="space-y-2 rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold">{label}</span>
              <span className={cn("h-3 w-3 rounded-sm", COVERAGE_STYLES[day.state].className)} />
              <span className="text-xs text-muted-foreground">
                {day.state === "CLOSED" ? "Closed today" : `${day.working.length} working · ${day.required} required`}
              </span>
            </div>
            <PeopleList title="Working" empty="Nobody" rosterId={rosterId} people={day.working.map((w) => ({ ...w, status: "WORKING" as const, reason: w.role === "COVER" ? "Covering today (assigned backup)" : w.role === "BACKUP" ? "Backup" : "Primary" }))} />
            <PeopleList title="Off" empty="Nobody" rosterId={rosterId} people={day.off} />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

type Person = { employeeId: string; name: string; status: DayCoverage["off"][number]["status"]; reason: string };

function PeopleList({ title, empty, people, rosterId }: { title: string; empty: string; people: Person[]; rosterId: string }) {
  return (
    <div>
      <div className="mb-1 text-xs font-medium text-muted-foreground">{title}</div>
      {people.length === 0 ? (
        <p className="text-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-1">
          {people.map((p) => (
            <li key={p.employeeId} className="flex items-center gap-2 text-sm">
              <StatusCell status={p.status} className="w-8 shrink-0" />
              <Link href={`/roster/${rosterId}/employee?employee=${p.employeeId}`} className="hover:underline">
                {p.name}
              </Link>
              <span className="text-xs text-muted-foreground">{p.reason}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
