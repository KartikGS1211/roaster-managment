// CSV exports of a roster: the grid (employees x dates, status codes) and its issues. Pure.

import { formatDisplayDate } from "../dates";
import type { EntryStatus, Issue } from "../types";
import type { RosterGrid } from "./grid";
import { ISSUE_TYPE_LABELS } from "./issues-view";

/** Short codes used in the grid and in the CSV. */
export const STATUS_CODES: Record<EntryStatus, string> = {
  WORKING: "W",
  WEEKLY_OFF: "WO",
  HOLIDAY: "H",
  LEAVE: "L",
  COMP_OFF: "CO",
};

/**
 * One CSV field. Quotes it when needed (RFC 4180), and neutralises text a spreadsheet would run
 * as a formula (a name starting with "=", "+", "-" or "@").
 */
export function csvField(value: string | number | null | undefined): string {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

const toCsv = (rows: (string | number | null | undefined)[][]) => rows.map((r) => r.map(csvField).join(",")).join("\r\n") + "\r\n";

/** Pod, Employee, then one column per date (YYYY-MM-DD) holding the status code (W, WO, H, L, CO). */
export function rosterGridCsv(grid: RosterGrid): string {
  const header = ["Pod", "Employee", ...grid.dates.map((d) => d.date)];
  const rows = grid.pods.flatMap((pod) =>
    pod.employees.map((e) => [
      pod.name,
      e.name,
      ...grid.dates.map((d) => {
        const cell = grid.cells[`${e.id}|${d.date}`];
        return cell ? STATUS_CODES[cell.status] : "";
      }),
    ]),
  );
  return toCsv([header, ...rows]);
}

export type IssueCsvNames = {
  /** employeeId -> name */
  employees: Record<string, string>;
  /** brandId -> name */
  brands: Record<string, string>;
  /** processId -> process name */
  processes: Record<string, string>;
};

/** One row per issue, HARD first, then by date. Suggestions are joined with " | ". */
export function issuesCsv(issues: Issue[], names: IssueCsvNames): string {
  const header = ["Severity", "Type", "Date", "Day", "Brand", "Process", "Employees", "Message", "Suggestions"];
  const sorted = [...issues].sort(
    (a, b) =>
      (a.severity === b.severity ? 0 : a.severity === "HARD" ? -1 : 1) ||
      (a.date ?? "").localeCompare(b.date ?? "") ||
      a.id.localeCompare(b.id),
  );
  const rows = sorted.map((i) => [
    i.severity,
    ISSUE_TYPE_LABELS[i.type],
    i.date ?? "",
    i.date ? formatDisplayDate(i.date) : "",
    i.brandId ? (names.brands[i.brandId] ?? "") : "",
    i.processId ? (names.processes[i.processId] ?? "") : "",
    i.employeeIds.map((id) => names.employees[id] ?? id).join("; "),
    i.message,
    i.suggestions
      .map((s) =>
        s.action === "ASSIGN_BACKUP" && s.employeeId ? `Assign ${names.employees[s.employeeId] ?? s.employeeId} as backup` : s.message,
      )
      .join(" | "),
  ]);
  return toCsv([header, ...rows]);
}
