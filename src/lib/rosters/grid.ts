// PURE: shapes a saved roster into what the Company Roster grid draws. All grouping, counting
// and lookups happen here once, so the UI does one map lookup per cell instead of array searches.

import { getDatesInMonth, getWeekday } from "../dates";
import type { DateString, EntryStatus, Issue, MonthString, RosterEntry } from "../types";

const WEEKDAY_LETTER = ["S", "M", "T", "W", "T", "F", "S"];

export type GridInput = {
  month: MonthString;
  entries: RosterEntry[];
  issues: Issue[];
  employees: { id: string; name: string; podId: string }[];
  pods: { id: string; name: string; leadEmployeeId: string | null }[];
  assignments: { employeeId: string; brandName: string; processName: string }[];
  holidays: { date: DateString; name: string }[];
};

export type GridDate = {
  date: DateString;
  day: number;
  weekdayLetter: string;
  isSunday: boolean;
  holiday: string | null;
  issueCount: number;
  hardCount: number;
};

export type GridEmployee = { id: string; name: string; isLead: boolean; brands: string };
export type GridPod = { id: string; name: string; employees: GridEmployee[] };
export type GridCell = { status: EntryStatus; isManual: boolean };

export type RosterGrid = {
  dates: GridDate[];
  pods: GridPod[];
  /** Key: cellKey(employeeId, date). */
  cells: Record<string, GridCell>;
};

export const cellKey = (employeeId: string, date: DateString) => `${employeeId}|${date}`;

export function buildRosterGrid(input: GridInput): RosterGrid {
  const cells: Record<string, GridCell> = {};
  for (const e of input.entries) cells[cellKey(e.employeeId, e.date)] = { status: e.status, isManual: e.isManual };

  const dates = dateColumns(input.month, input.holidays, input.issues);
  return { dates, pods: groupByPod(input), cells };
}

/** One column per day: weekday letter, Sunday/holiday flags and the issues dated that day. */
export function dateColumns(
  month: MonthString,
  holidays: { date: DateString; name: string }[],
  issues: Issue[],
): GridDate[] {
  const holidayByDate = new Map(holidays.map((h) => [h.date, h.name]));
  const issuesByDate = new Map<DateString, { all: number; hard: number }>();
  for (const issue of issues) {
    if (!issue.date) continue;
    const c = issuesByDate.get(issue.date) ?? { all: 0, hard: 0 };
    c.all += 1;
    if (issue.severity === "HARD") c.hard += 1;
    issuesByDate.set(issue.date, c);
  }

  return getDatesInMonth(month).map((date) => {
    const weekday = getWeekday(date);
    const counts = issuesByDate.get(date);
    return {
      date,
      day: Number(date.slice(8, 10)),
      weekdayLetter: WEEKDAY_LETTER[weekday],
      isSunday: weekday === 0,
      holiday: holidayByDate.get(date) ?? null,
      issueCount: counts?.all ?? 0,
      hardCount: counts?.hard ?? 0,
    };
  });
}

/** Only employees who appear in the roster; pods by name, lead first, then by name. */
function groupByPod(input: GridInput): GridPod[] {
  const rostered = new Set(input.entries.map((e) => e.employeeId));
  const leads = new Set(input.pods.map((p) => p.leadEmployeeId).filter(Boolean));
  const brands = brandsByEmployee(input.assignments);

  const byPod = new Map<string, GridEmployee[]>();
  for (const e of input.employees) {
    if (!rostered.has(e.id)) continue;
    const list = byPod.get(e.podId) ?? [];
    list.push({ id: e.id, name: e.name, isLead: leads.has(e.id), brands: brands.get(e.id) ?? "No assignments" });
    byPod.set(e.podId, list);
  }

  return input.pods
    .filter((p) => byPod.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => ({
      id: p.id,
      name: p.name,
      employees: byPod.get(p.id)!.sort((a, b) => Number(b.isLead) - Number(a.isLead) || a.name.localeCompare(b.name)),
    }));
}

/** "Chai Tales (ACC, CS, NDR), Mitti Pots (CS)" */
function brandsByEmployee(assignments: GridInput["assignments"]): Map<string, string> {
  const grouped = new Map<string, Map<string, string[]>>();
  for (const a of assignments) {
    const byBrand = grouped.get(a.employeeId) ?? new Map<string, string[]>();
    byBrand.set(a.brandName, [...(byBrand.get(a.brandName) ?? []), a.processName]);
    grouped.set(a.employeeId, byBrand);
  }
  const result = new Map<string, string>();
  for (const [employeeId, byBrand] of grouped) {
    const parts = [...byBrand.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([brand, processes]) => `${brand} (${processes.sort().join(", ")})`);
    result.set(employeeId, parts.join(", "));
  }
  return result;
}
