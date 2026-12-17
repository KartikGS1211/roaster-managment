"use client";

// Process view: required vs actual headcount for every day, with who works and who is off.

import { cn } from "cn";
import Link from "next/link";
import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDisplayDate } from "@/lib/dates";
import type { GridDate } from "@/lib/rosters/grid";
import type { DayCoverage } from "@/lib/rosters/views";
import { COVERAGE_STYLES, CoverageBar, CoverageLegend } from "./coverage-bar";
import { DatePicker } from "./date-picker";

const STATE_TEXT = { SPARE: "Spare", AT_MIN: "At minimum", GAP: "Gap", CLOSED: "Closed" } as const;

type Props = { rosterId: string; coverage: DayCoverage[]; dates: GridDate[]; issuesByDate: Record<string, string[]> };

export function ProcessDays({ rosterId, coverage, dates, issuesByDate }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const holidays = new Map(dates.map((d) => [d.date, d.holiday]));

  function select(date: string) {
    setSelected(date);
    document.getElementById(`day-${date}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <DatePicker dates={dates} value={selected} onChange={select} />
        <CoverageBar
          label="this process"
          selected={selected}
          onSelect={select}
          days={coverage.map((c) => ({ date: c.date, state: c.state, required: c.required, working: c.working.length }))}
        />
      </div>
      <CoverageLegend />

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-32">Date</TableHead>
              <TableHead className="text-right">Required</TableHead>
              <TableHead className="text-right">Working</TableHead>
              <TableHead>Coverage</TableHead>
              <TableHead>Working</TableHead>
              <TableHead>Off (why)</TableHead>
              <TableHead>Issue</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {coverage.map((c) => (
              <TableRow key={c.date} id={`day-${c.date}`} data-state={selected === c.date ? "selected" : undefined} className="scroll-mt-24 align-top">
                <TableCell className="whitespace-nowrap">
                  <div>{formatDisplayDate(c.date)}</div>
                  {holidays.get(c.date) && <div className="text-xs text-sky-700">{holidays.get(c.date)}</div>}
                </TableCell>
                <TableCell className="text-right tabular-nums">{c.state === "CLOSED" ? "–" : c.required}</TableCell>
                <TableCell className={cn("text-right tabular-nums", c.state === "GAP" && "font-semibold text-red-600")}>
                  {c.working.length}
                </TableCell>
                <TableCell>
                  <span className="flex items-center gap-1.5 whitespace-nowrap">
                    <span className={cn("h-3 w-3 rounded-sm", COVERAGE_STYLES[c.state].className)} />
                    {STATE_TEXT[c.state]}
                  </span>
                </TableCell>
                <TableCell className="whitespace-normal">
                  <Names rosterId={rosterId} people={c.working.map((w) => ({ ...w, note: w.role === "COVER" ? "covering today" : w.role === "BACKUP" ? "backup" : null }))} />
                </TableCell>
                <TableCell className="whitespace-normal">
                  <Names rosterId={rosterId} people={c.off.map((o) => ({ ...o, note: o.reason }))} />
                </TableCell>
                <TableCell className="max-w-72 text-xs whitespace-normal text-red-700">{issuesByDate[c.date]?.join(" ")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function Names({ rosterId, people }: { rosterId: string; people: { employeeId: string; name: string; note: string | null }[] }) {
  if (people.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="flex flex-col gap-0.5">
      {people.map((p) => (
        <span key={p.employeeId}>
          <Link href={`/roster/${rosterId}/employee?employee=${p.employeeId}`} className="hover:underline">
            {p.name}
          </Link>
          {p.note && <span className="text-xs text-muted-foreground"> · {p.note}</span>}
        </span>
      ))}
    </span>
  );
}
