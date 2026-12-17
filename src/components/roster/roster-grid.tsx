"use client";

// The Company Roster grid: employees (grouped by pod) × dates. The table is memoised and never
// re-renders on hover; a single floating tooltip follows the mouse instead of one per cell.

import { cn } from "cn";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { formatDisplayDate } from "@/lib/dates";
import { cellKey, type GridEmployee, type RosterGrid as Grid } from "@/lib/rosters/grid";
import { StatusCell } from "./status-cell";
import { STATUS_STYLES } from "./status-styles";

type Hover = { employeeId: string; date: string; x: number; y: number; below: boolean };

/** Cells (cellKey) and whole date columns to outline; a new token scrolls them into view again. */
export type GridHighlight = { cells: ReadonlySet<string>; dates: ReadonlySet<string>; token: number };

/** Called when an editable cell is clicked (or Enter / Space is pressed on it). */
export type EditCellHandler = (cell: { employeeId: string; date: string }, element: HTMLElement) => void;

type Props = { grid: Grid; highlight?: GridHighlight | null; onEditCell?: EditCellHandler };

export function RosterGrid({ grid, highlight = null, onEditCell }: Props) {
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
      <GridTable grid={grid} highlight={highlight} onHover={onHover} onLeave={onLeave} onEditCell={onEditCell} />
      {hover && <CellTooltip grid={grid} hover={hover} />}
    </>
  );
}

type TableProps = {
  grid: Grid;
  highlight: GridHighlight | null;
  onHover: (e: MouseEvent<HTMLDivElement>) => void;
  onLeave: () => void;
  onEditCell?: EditCellHandler;
};

/** The cell element behind a click or key press, if any. */
function cellOf(target: EventTarget): HTMLElement | null {
  return (target as HTMLElement).closest<HTMLElement>("[data-emp]");
}

const GridTable = memo(function GridTable({ grid, highlight, onHover, onLeave, onEditCell }: TableProps) {
  const columns = grid.dates.length + 1;
  const scroller = useRef<HTMLDivElement>(null);

  // Bring the first highlighted cell (or column header) into view, inside the grid's own scroll area.
  useEffect(() => {
    if (!highlight) return;
    const target = scroller.current?.querySelector<HTMLElement>("[data-hl]");
    target?.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
  }, [highlight]);

  return (
    <div
      ref={scroller}
      className="max-h-[calc(100vh-13rem)] max-w-full overflow-auto rounded-lg border overscroll-contain"
      onMouseOver={onHover}
      onMouseLeave={onLeave}
      onClick={
        onEditCell &&
        ((e: MouseEvent) => {
          const cell = cellOf(e.target);
          if (cell) onEditCell({ employeeId: cell.dataset.emp!, date: cell.dataset.date! }, cell);
        })
      }
      onKeyDown={
        onEditCell &&
        ((e: KeyboardEvent) => {
          const cell = cellOf(e.target);
          if (!cell || (e.key !== "Enter" && e.key !== " ")) return;
          e.preventDefault();
          onEditCell({ employeeId: cell.dataset.emp!, date: cell.dataset.date! }, cell);
        })
      }
    >
      <table className="border-separate border-spacing-0 text-xs">
        <thead>
          <tr>
            <th className="sticky top-0 left-0 z-30 w-28 min-w-28 border-r border-b bg-background px-2 py-1 text-left font-medium sm:w-38 sm:min-w-38">
              Employee
            </th>
            {grid.dates.map((d) => (
              <th
                key={d.date}
                title={headerTitle(d)}
                data-hl={highlight?.dates.has(d.date) || undefined}
                className={cn(
                  "sticky top-0 z-20 w-7 min-w-7 border-b bg-background px-0 py-1 text-center font-normal sm:w-[30px] sm:min-w-[30px]",
                  d.isSunday && "bg-rose-50 text-rose-700",
                  d.holiday && "bg-sky-100 text-sky-800",
                  highlight?.dates.has(d.date) && "bg-red-100 text-red-800 ring-2 ring-red-600 ring-inset",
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
            <PodRows
              key={pod.id}
              name={pod.name}
              employees={pod.employees}
              grid={grid}
              columns={columns}
              highlight={highlight}
              editable={!!onEditCell}
            />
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

type PodRowsProps = {
  name: string;
  employees: GridEmployee[];
  grid: Grid;
  columns: number;
  highlight: GridHighlight | null;
  editable: boolean;
};

function PodRows({ name, employees, grid, columns, highlight, editable }: PodRowsProps) {
  return (
    <>
      <tr>
          <th className="sticky left-0 z-10 max-w-28 border-r border-b bg-muted px-2 py-1 text-left font-semibold sm:max-w-38">
          {name} <span className="font-normal text-muted-foreground">· {employees.length}</span>
        </th>
        <td colSpan={columns - 1} className="border-b bg-muted" />
      </tr>
      {employees.map((e) => (
        <tr key={e.id} className="hover:[&>td]:bg-muted/40">
          <th scope="row" className="sticky left-0 z-10 max-w-28 border-r bg-background px-2 py-0 text-left font-normal sm:max-w-38">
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
            const key = cellKey(e.id, d.date);
            const cell = grid.cells[key];
            const label = cell ? STATUS_STYLES[cell.status].label : "No entry";
            const marked = highlight?.cells.has(key) ?? false;
            return (
              <td key={d.date} className="p-px">
                <StatusCell
                  status={cell?.status ?? null}
                  isManual={cell?.isManual}
                  data-emp={e.id}
                  data-date={d.date}
                  data-hl={marked || undefined}
                  role={editable ? "button" : undefined}
                  tabIndex={editable ? 0 : undefined}
                  aria-haspopup={editable ? "dialog" : undefined}
                  className={cn(
                    marked && "z-[1] ring-2 ring-red-600 ring-offset-1",
                    editable && "cursor-pointer outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring",
                  )}
                  aria-label={`${e.name}, ${formatDisplayDate(d.date)}: ${label}${cell?.isManual ? " (edited by hand)" : ""}`}
                />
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
