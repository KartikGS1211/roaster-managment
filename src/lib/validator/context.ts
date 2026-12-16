// PURE: indexes the validator's input once so each check can look things up quickly.

import { getDatesInMonth, isDateInRange } from "../dates";
import type {
  Assignment,
  Brand,
  DateString,
  Demand,
  Employee,
  EntryStatus,
  Leave,
  MonthString,
  Process,
  RosterEntry,
  SettingsConfig,
  TemporaryCover,
} from "../types";

export type ValidateRosterInput = {
  month: MonthString;
  employees: Employee[];
  assignments: Assignment[];
  processes: Process[];
  brands: Brand[];
  demand: Demand;
  entries: RosterEntry[];
  leaves: Leave[];
  /** One-day covers (assigned backups). Each counts toward its process on its date only. */
  temporaryCovers?: TemporaryCover[];
  /** Global defaults. Per-employee limits (maxConsecutiveWorkDays, weeklyOffsPerWeek) take precedence. */
  settings: SettingsConfig;
};

export type ValidationContext = {
  dates: DateString[];
  month: MonthString;
  demand: Demand;
  /** Employees that have at least one roster entry this month (the people on this roster). */
  rosteredEmployees: Employee[];
  assignmentsByProcess: Map<string, Assignment[]>;
  assignmentsByEmployee: Map<string, Assignment[]>;
  /** Employees covering a process on a date without being assigned to it. */
  coversOn(processId: string, date: DateString): string[];
  process(id: string): Process;
  brand(id: string): Brand;
  employeeName(id: string): string;
  status(employeeId: string, date: DateString): EntryStatus | undefined;
  isOnApprovedLeave(employeeId: string, date: DateString): boolean;
  /** Demand for a process on a date; 0 when the process is closed or not in the demand. */
  required(processId: string, date: DateString): number;
};

export function buildContext(input: ValidateRosterInput): ValidationContext {
  const dates = getDatesInMonth(input.month);
  const employeeById = byId(input.employees);
  const processById = byId(input.processes);
  const brandById = byId(input.brands);

  assertDemandCoversMonth(input.demand, dates);

  const statusByKey = new Map<string, EntryStatus>();
  const rosteredIds = new Set<string>();
  for (const entry of input.entries) {
    const key = `${entry.employeeId}|${entry.date}`;
    if (statusByKey.has(key)) throw new Error(`Two roster entries for employee ${entry.employeeId} on ${entry.date}`);
    statusByKey.set(key, entry.status);
    if (dates.includes(entry.date)) rosteredIds.add(entry.employeeId);
  }

  // Sorted so names and processes appear in the same order in messages whatever the input order.
  const assignments = [...input.assignments].sort(
    (a, b) => a.employeeId.localeCompare(b.employeeId) || a.processId.localeCompare(b.processId),
  );

  const covers = new Map<string, string[]>();
  for (const c of input.temporaryCovers ?? []) {
    const key = `${c.processId}|${c.date}`;
    covers.set(key, [...new Set([...(covers.get(key) ?? []), c.employeeId])].sort());
  }

  const approvedLeaves = groupBy(
    input.leaves.filter((l) => l.status === "APPROVED"),
    (l) => l.employeeId,
  );

  return {
    dates,
    month: input.month,
    demand: input.demand,
    rosteredEmployees: input.employees.filter((e) => rosteredIds.has(e.id)),
    assignmentsByProcess: groupBy(assignments, (a) => a.processId),
    assignmentsByEmployee: groupBy(assignments, (a) => a.employeeId),
    coversOn: (processId, date) => covers.get(`${processId}|${date}`) ?? [],
    process: (id) => mustGet(processById, id, "process"),
    brand: (id) => mustGet(brandById, id, "brand"),
    employeeName: (id) => mustGet(employeeById, id, "employee").name,
    status: (employeeId, date) => statusByKey.get(`${employeeId}|${date}`),
    isOnApprovedLeave: (employeeId, date) =>
      (approvedLeaves.get(employeeId) ?? []).some((l) => isDateInRange(date, l.fromDate, l.toDate)),
    required: (processId, date) => input.demand[processId]?.[date] ?? 0,
  };
}

/** Demand built for a different month would silently report "no issues"; refuse it instead. */
function assertDemandCoversMonth(demand: Demand, dates: DateString[]) {
  for (const [processId, byDate] of Object.entries(demand)) {
    const missing = dates.find((d) => byDate[d] === undefined);
    if (missing) throw new Error(`Demand for process ${processId} has no value for ${missing}; was it built for this month?`);
  }
}

function byId<T extends { id: string }>(items: T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    map.set(k, [...(map.get(k) ?? []), item]);
  }
  return map;
}

function mustGet<T>(map: Map<string, T>, id: string, kind: string): T {
  const value = map.get(id);
  if (value === undefined) throw new Error(`Unknown ${kind} "${id}" referenced in validator input`);
  return value;
}
