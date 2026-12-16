"use client";

// The Company Roster grid: employees (grouped by pod) × dates. The table is memoised and never
// re-renders on hover; a single floating tooltip follows the mouse instead of one per cell.

import { cn } from "cn";
import { memo, useCallback, useMemo, useState, type MouseEvent } from "react";
import { formatDisplayDate } from "@/lib/dates";
import { cellKey, type GridEmployee, type RosterGrid as Grid } from "@/lib/rosters/grid";
import { STATUS_STYLES } from "./status-styles";

type Hover = { employeeId: string; date: string; x: number; y: number; below: boolean };

export function RosterGrid({ grid }: { grid: Grid }) {
  const [hover, setHover] = useState<Hover | null>(null);

  const onHover = useCallback((event: MouseEvent<HTMLDivElement>) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-emp]");
    if (!target) return setHover(null);
    const rect = target.getBoundingClientRect();
    setHover({
      employeeId: target.dataset.emp!,
      date: target.dataset.date!,
      x: rect.left + rect.width / 2,
      y: rect.top < 140 ? rect.bottom + 6 : rect.top - 6,
      below: rect.top < 140,
    });
  }, []);
  const onLeave = useCallback(() => setHover(null), []);

  return (
    <>
      <GridTable grid={grid} onHover={onHover} onLeave={onLeave} />
      {hover && <CellTooltip grid={grid} hover={hover} />}
    </>
  );
}

type TableProps = { grid: Grid; onHover: (e: MouseEvent<HTMLDivElement>) => void; onLeave: () => void };

const GridTable = memo(function GridTable({ grid, onHover, onLeave }: TableProps) {
  const columns = grid.dates.length + 1;
  return (
    <div
      className="max-h-[calc(100vh-15rem)] overflow-auto rounded-lg border"
      onMouseOver={onHover}
      onMouseLeave={onLeave}
    >
      <table className="border-separate border-spacing-0 text-xs">
        <thead>
          <tr>
            <th className="sticky top-0 left-0 z-30 w-38 min-w-38 border-r border-b bg-background px-2 py-1 text-left font-medium">
              Employee
            </th>
            {grid.dates.map((d) => (
              <th
                key={d.date}
                title={headerTitle(d)}
                className={cn(
                  "sticky top-0 z-20 w-[26px] min-w-[26px] border-b bg-background px-0 py-1 text-center font-normal",
                  d.isSunday && "bg-rose-50 text-rose-700",
                  d.holiday && "bg-sky-100 text-sky-800",
                )}
              >
                <span className="relative block">
                  {d.hardCount > 0 && (
                    <span aria-label="Has HARD issues" className="absolute inset-x-1 -top-1 h-1 rounded-b bg-red-500" />
                  )}
                  <span className="block text-[10px] leading-3 opacity-70">{d.weekdayLetter}</span>
                  <span className="block font-medium leading-4">{d.day}</span>
                </span>
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {grid.pods.map((pod) => (
            <PodRows key={pod.id} name={pod.name} employees={pod.employees} grid={grid} columns={columns} />
          ))}
        </tbody>

        <tfoot>
          <tr>
            <th className="sticky bottom-0 left-0 z-30 border-t border-r bg-muted px-2 py-1 text-left font-medium">
              Issues per day
            </th>
            {grid.dates.map((d) => (
              <td
                key={d.date}
                title={`${formatDisplayDate(d.date)}: ${d.issueCount} issue(s), ${d.hardCount} HARD`}
                className={cn(
                  "sticky bottom-0 z-20 border-t bg-muted py-1 text-center tabular-nums",
                  d.hardCount > 0 ? "font-semibold text-red-600" : d.issueCount > 0 ? "text-amber-700" : "text-muted-foreground/60",
                )}
              >
                {d.issueCount || "·"}
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
});

function PodRows({ name, employees, grid, columns }: { name: string; employees: GridEmployee[]; grid: Grid; columns: number }) {
  return (
    <>
      <tr>
        <th className="sticky left-0 z-10 border-r border-b bg-muted px-2 py-1 text-left font-semibold">
          {name} <span className="font-normal text-muted-foreground">· {employees.length}</span>
        </th>
        <td colSpan={columns - 1} className="border-b bg-muted" />
      </tr>
      {employees.map((e) => (
        <tr key={e.id} className="hover:[&>td]:bg-muted/40">
          <th scope="row" className="sticky left-0 z-10 max-w-38 border-r bg-background px-2 py-0 text-left font-normal">
            <span className="flex items-center gap-1">
              <span className="truncate" title={e.name}>
                {e.name}
              </span>
              {e.isLead && (
                <span title="Pod lead" className="shrink-0 rounded bg-primary px-1 text-[9px] font-semibold leading-4 text-primary-foreground">
                  LEAD
                </span>
              )}
            </span>
          </th>
          {grid.dates.map((d) => {
            const cell = grid.cells[cellKey(e.id, d.date)];
            const style = cell ? STATUS_STYLES[cell.status] : null;
            return (
              <td key={d.date} className="p-px">
                <div
                  data-emp={e.id}
                  data-date={d.date}
                  aria-label={`${e.name}, ${formatDisplayDate(d.date)}: ${style?.label ?? "No entry"}${cell?.isManual ? " (edited by hand)" : ""}`}
                  className={cn(
                    "relative flex h-6 items-center justify-center rounded-sm text-[10px] font-semibold",
                    style?.className ?? "text-muted-foreground",
                  )}
                >
                  {style?.code ?? "–"}
                  {cell?.isManual && <span className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-violet-600" />}
                </div>
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

function CellTooltip({ grid, hover }: { grid: Grid; hover: Hover }) {
  const employees = useMemo(() => new Map(grid.pods.flatMap((p) => p.employees.map((e) => [e.id, e] as const))), [grid]);
  const employee = employees.get(hover.employeeId);
  const cell = grid.cells[cellKey(hover.employeeId, hover.date)];
  const day = grid.dates.find((d) => d.date === hover.date);
  if (!employee) return null;

  return (
    <div
      role="tooltip"
      style={{ left: hover.x, top: hover.y }}
      className={cn(
        "pointer-events-none fixed z-50 w-64 -translate-x-1/2 rounded-md bg-foreground px-3 py-2 text-xs text-background shadow-lg",
        hover.below ? "" : "-translate-y-full",
      )}
    >
      <div className="font-semibold">{employee.name}</div>
      <div className="opacity-80">
        {formatDisplayDate(hover.date)}
        {day?.holiday ? ` · ${day.holiday}` : ""}
      </div>
      <div className="mt-1">
        Status: <span className="font-medium">{cell ? STATUS_STYLES[cell.status].label : "No entry"}</span>
        {cell?.isManual ? " (edited by hand)" : ""}
      </div>
      <div className="mt-1 opacity-80">Brands: {employee.brands}</div>
    </div>
  );
}

function headerTitle(d: Grid["dates"][number]) {
  const parts = [formatDisplayDate(d.date)];
  if (d.holiday) parts.push(`Holiday: ${d.holiday}`);
  if (d.issueCount) parts.push(`${d.issueCount} issue(s), ${d.hardCount} HARD`);
  return parts.join(" · ");
}
