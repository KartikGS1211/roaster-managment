"use client";

// Brand view: every process of the brand with its people and a coverage bar for the month.
// Clicking a day (on a bar or the date strip) shows who works and who is off, and why.

import Link from "next/link";
import { useState } from "react";
import { CALENDAR_TYPE_LABELS } from "@/components/admin/labels";
import { StaffingBadge } from "@/components/staffing-badge";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { GridDate } from "@/lib/rosters/grid";
import type { DayCoverage, ProcessSummary } from "@/lib/rosters/views";
import { CoverageBar, CoverageLegend } from "./coverage-bar";
import { DatePicker } from "./date-picker";
import { DayDetails } from "./day-details";

export type BrandProcess = ProcessSummary & { coverage: DayCoverage[] };

type Props = { rosterId: string; processes: BrandProcess[]; dates: GridDate[]; initialDate: string };

export function BrandCoverage({ rosterId, processes, dates, initialDate }: Props) {
  const [selected, setSelected] = useState(initialDate);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
  const day = dates.find((d) => d.date === selected) ?? null;
  const selectDate = (date: string) => {
    setSelected(date);
    if (window.matchMedia("(max-width: 639px)").matches) setMobileDetailsOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(12rem,16rem)_minmax(0,1fr)] sm:items-center">
        <span className="text-xs text-muted-foreground">Click a day to see who covers it.</span>
        <DatePicker dates={dates} value={selected} onChange={selectDate} />
        {processes.map((p) => (
          <ProcessRow key={p.id} rosterId={rosterId} process={p} selected={selected} onSelect={selectDate} />
        ))}
      </div>
      <CoverageLegend />
      {day && <div className="hidden sm:block"><DayDetails rosterId={rosterId} date={day.date} holiday={day.holiday} rows={processes.map((p) => ({ label: p.name, day: p.coverage.find((c) => c.date === selected)! }))} /></div>}
      <Sheet open={mobileDetailsOpen} onOpenChange={setMobileDetailsOpen}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto sm:hidden">
          <SheetHeader><SheetTitle>Coverage details</SheetTitle></SheetHeader>
          {day && <div className="px-4 pb-4"><DayDetails rosterId={rosterId} date={day.date} holiday={day.holiday} rows={processes.map((p) => ({ label: p.name, day: p.coverage.find((c) => c.date === selected)! }))} /></div>}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ProcessRow({ rosterId, process: p, selected, onSelect }: { rosterId: string; process: BrandProcess; selected: string; onSelect: (d: string) => void }) {
  return (
    <>
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link href={`/roster/${rosterId}/process?process=${p.id}`} className="font-semibold hover:underline">
            {p.name}
          </Link>
          <Badge variant="outline" className="text-[10px]">
            {CALENDAR_TYPE_LABELS[p.calendarType]}
          </Badge>
        </div>
        <ul className="space-y-0.5 text-xs">
          {p.assignees.map((a) => (
            <li key={a.employeeId} className="flex items-center gap-1.5">
              <Link href={`/roster/${rosterId}/employee?employee=${a.employeeId}`} className="hover:underline">
                {a.name}
              </Link>
              <span className="text-muted-foreground">
                {a.role === "BACKUP" ? "Backup" : "Primary"} · {a.allocationPercent}%
              </span>
            </li>
          ))}
        </ul>
        <StaffingBadge count={p.assignees.length} />
      </div>
      <CoverageBar
        label={p.name}
        selected={selected}
        onSelect={onSelect}
        days={p.coverage.map((c) => ({ date: c.date, state: c.state, required: c.required, working: c.working.length }))}
      />
    </>
  );
}
