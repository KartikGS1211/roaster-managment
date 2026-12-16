// PURE: the Pod, Brand, Process and Employee views of a saved roster. Everything is computed from
// one index built once, and counts people exactly like the validator does: an assigned employee
// (any role) counts toward a process when WORKING on a day the process requires staff, and so does
// someone with a one-day cover (an assigned backup) on that day.

import { getDatesInMonth, getWeeksInMonth, isDateInRange } from "../dates";
import { compOffCreditsFrom, type CompOffCredit } from "../scheduler/comp-off";
import type {
  Assignment,
  AssignmentRole,
  Brand,
  CalendarType,
  DateString,
  Demand,
  EntryStatus,
  Leave,
  LeaveType,
  MonthString,
  Process,
  RosterEntry,
  TemporaryCover,
} from "../types";

export type RosterViewInput = {
  month: MonthString;
  entries: RosterEntry[];
  demand: Demand;
  holidays: { date: DateString; name: string }[];
  leaves: Leave[];
  assignments: Assignment[];
  processes: Process[];
  brands: Brand[];
  employees: { id: string; name: string }[];
  settings: { compOffOnHolidayWork: boolean };
  temporaryCovers?: TemporaryCover[];
};

/** Role shown for someone covering a process for one day without being assigned to it. */
export type CoverRole = AssignmentRole | "COVER";

export type RosterIndex = ReturnType<typeof indexRoster>;

export function indexRoster(input: RosterViewInput) {
  const dates = getDatesInMonth(input.month);
  const dateIndex = new Map(dates.map((d, i) => [d, i]));
  const entries = new Map(input.entries.map((e) => [`${e.employeeId}|${e.date}`, e]));
  const names = new Map(input.employees.map((e) => [e.id, e.name]));
  const holidays = new Map(input.holidays.map((h) => [h.date, h.name]));
  const processes = new Map(input.processes.map((p) => [p.id, p]));
  const brands = new Map(input.brands.map((b) => [b.id, b]));
  const approvedLeaves = input.leaves.filter((l) => l.status === "APPROVED");

  const byProcess = new Map<string, Assignment[]>();
  const byEmployee = new Map<string, Assignment[]>();
  for (const a of [...input.assignments].sort((x, y) => x.employeeId.localeCompare(y.employeeId))) {
    if (!processes.has(a.processId)) continue; // e.g. a process of an inactive brand
    byProcess.set(a.processId, [...(byProcess.get(a.processId) ?? []), a]);
    byEmployee.set(a.employeeId, [...(byEmployee.get(a.employeeId) ?? []), a]);
  }

  const covers = input.temporaryCovers ?? [];
  const coversOn = (processId: string, date: DateString) =>
    covers.filter((c) => c.processId === processId && c.date === date && !(byEmployee.get(c.employeeId) ?? []).some((a) => a.processId === processId));
  const required = (processId: string, date: DateString) => input.demand[processId]?.[date] ?? 0;
  const entry = (employeeId: string, date: DateString) => entries.get(`${employeeId}|${date}`);
  const rostered = [...new Set(input.entries.map((e) => e.employeeId))].sort();

  const credits = compOffCreditsFrom(
    {
      employeeIds: rostered,
      dates,
      status: (employeeId, i) => entry(employeeId, dates[i])?.status ?? null,
      processesOf: (employeeId, i) => [
        ...(byEmployee.get(employeeId) ?? []).map((a) => a.processId),
        ...covers.filter((c) => c.employeeId === employeeId && c.date === dates[i]).map((c) => c.processId),
      ],
      required: (processId, i) => required(processId, dates[i]),
    },
    new Set(holidays.keys()),
    input.settings.compOffOnHolidayWork,
  );

  return {
    month: input.month,
    dates,
    dateIndex,
    entry,
    required,
    name: (employeeId: string) => names.get(employeeId) ?? "Unknown employee",
    holiday: (date: DateString) => holidays.get(date) ?? null,
    process: (processId: string) => processes.get(processId),
    brand: (brandId: string) => brands.get(brandId),
    processesOfBrand: (brandId: string) =>
      input.processes.filter((p) => p.brandId === brandId).sort((a, b) => a.name.localeCompare(b.name)),
    assigneesOf: (processId: string) => byProcess.get(processId) ?? [],
    assignmentsOf: (employeeId: string) => byEmployee.get(employeeId) ?? [],
    coversOn,
    coversOf: (employeeId: string) => covers.filter((c) => c.employeeId === employeeId && processes.has(c.processId)),
    leaveOn: (employeeId: string, date: DateString) =>
      approvedLeaves.find((l) => l.employeeId === employeeId && isDateInRange(date, l.fromDate, l.toDate)) ?? null,
    leavesOf: (employeeId: string) =>
      approvedLeaves
        .filter((l) => l.employeeId === employeeId && l.toDate >= dates[0] && l.fromDate <= dates[dates.length - 1])
        .sort((a, b) => a.fromDate.localeCompare(b.fromDate)),
    creditsOf: (employeeId: string) => credits.filter((c) => c.employeeId === employeeId),
  };
}

// ── Why someone is not working ──

const LEAVE_WORDS: Record<LeaveType, string> = { PLANNED: "planned", SICK: "sick", COMP_OFF: "comp-off" };

export function offReason(ix: RosterIndex, employeeId: string, date: DateString): string {
  const status = ix.entry(employeeId, date)?.status;
  switch (status) {
    case undefined:
      return "Not on this roster (inactive or added later)";
    case "WEEKLY_OFF":
      return "Weekly off";
    case "HOLIDAY":
      return `Public holiday (${ix.holiday(date) ?? "holiday"})`;
    case "LEAVE": {
      const leave = ix.leaveOn(employeeId, date);
      return leave ? `On approved ${LEAVE_WORDS[leave.type]} leave` : "On leave";
    }
    case "COMP_OFF":
      return "Comp-off day";
    case "WORKING":
      return "Working";
  }
}

// ── Coverage of one process ──

export type CoverageState = "CLOSED" | "GAP" | "AT_MIN" | "SPARE";

export type DayCoverage = {
  date: DateString;
  required: number;
  state: CoverageState;
  working: { employeeId: string; name: string; role: CoverRole }[];
  off: { employeeId: string; name: string; role: CoverRole; status: EntryStatus | null; reason: string }[];
};

export function coverageState(required: number, working: number): CoverageState {
  if (required <= 0) return "CLOSED";
  if (working < required) return "GAP";
  return working === required ? "AT_MIN" : "SPARE";
}

export function processCoverage(ix: RosterIndex, processId: string): DayCoverage[] {
  const assignees = ix.assigneesOf(processId);
  return ix.dates.map((date) => {
    const required = ix.required(processId, date);
    const working: DayCoverage["working"] = [];
    const off: DayCoverage["off"] = [];
    for (const a of assignees) {
      const person = { employeeId: a.employeeId, name: ix.name(a.employeeId), role: a.role };
      const status = ix.entry(a.employeeId, date)?.status ?? null;
      if (status === "WORKING") working.push(person);
      else off.push({ ...person, status, reason: offReason(ix, a.employeeId, date) });
    }
    for (const c of ix.coversOn(processId, date)) {
      const person = { employeeId: c.employeeId, name: ix.name(c.employeeId), role: "COVER" as const };
      const status = ix.entry(c.employeeId, date)?.status ?? null;
      if (status === "WORKING") working.push(person);
      else off.push({ ...person, status, reason: offReason(ix, c.employeeId, date) });
    }
    return { date, required, state: coverageState(required, working.length), working, off };
  });
}

// ── People on a process ──

export type Assignee = { employeeId: string; name: string; role: AssignmentRole; allocationPercent: number };

export function assigneesOf(ix: RosterIndex, processId: string): Assignee[] {
  return ix
    .assigneesOf(processId)
    .map((a) => ({ employeeId: a.employeeId, name: ix.name(a.employeeId), role: a.role, allocationPercent: a.allocationPercent }))
    .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "PRIMARY" ? -1 : 1));
}

export type ProcessSummary = {
  id: string;
  name: string;
  brandName: string;
  calendarType: CalendarType;
  minStaffDefault: number;
  assignees: Assignee[];
  /** Exactly one person covers this process. */
  soleResource: boolean;
};

export function processSummary(ix: RosterIndex, processId: string): ProcessSummary | null {
  const p = ix.process(processId);
  if (!p) return null;
  const assignees = assigneesOf(ix, processId);
  return {
    id: p.id,
    name: p.name,
    brandName: ix.brand(p.brandId)?.name ?? "Unknown brand",
    calendarType: p.calendarType,
    minStaffDefault: p.minStaffDefault,
    assignees,
    soleResource: assignees.length === 1,
  };
}

/** Every process of a brand, each with its people and day-by-day coverage. */
export function brandView(ix: RosterIndex, brandId: string) {
  return ix.processesOfBrand(brandId).map((p) => ({ ...processSummary(ix, p.id)!, coverage: processCoverage(ix, p.id) }));
}

// ── One employee's month ──

export type CalendarDay = {
  date: DateString;
  day: number;
  status: EntryStatus | null;
  isManual: boolean;
  holiday: string | null;
  leaveType: LeaveType | null;
  compOff: CompOffCredit["reason"] | null;
};

export function employeeMonth(ix: RosterIndex, employeeId: string) {
  const credits = ix.creditsOf(employeeId);
  const creditByDate = new Map(credits.map((c) => [c.date, c.reason]));

  const toDay = (date: DateString): CalendarDay => {
    const e = ix.entry(employeeId, date);
    return {
      date,
      day: Number(date.slice(8, 10)),
      status: e?.status ?? null,
      isManual: e?.isManual ?? false,
      holiday: ix.holiday(date),
      leaveType: ix.leaveOn(employeeId, date)?.type ?? null,
      compOff: creditByDate.get(date) ?? null,
    };
  };

  // Monday-first weeks; blanks pad the first and last week.
  const weeks = getWeeksInMonth(ix.month).map((week) => {
    const days: (CalendarDay | null)[] = week.map(toDay);
    const firstWeekday = (new Date(`${week[0]}T00:00:00Z`).getUTCDay() + 6) % 7; // Mon = 0
    if (firstWeekday > 0) days.unshift(...Array<null>(firstWeekday).fill(null));
    while (days.length < 7) days.push(null);
    return days;
  });

  const totals: Partial<Record<EntryStatus, number>> = {};
  for (const date of ix.dates) {
    const s = ix.entry(employeeId, date)?.status;
    if (s) totals[s] = (totals[s] ?? 0) + 1;
  }

  const assignments = ix
    .assignmentsOf(employeeId)
    .map((a) => {
      const p = ix.process(a.processId)!;
      return {
        processId: p.id,
        brandId: p.brandId,
        brandName: ix.brand(p.brandId)?.name ?? "Unknown brand",
        processName: p.name,
        calendarType: p.calendarType,
        role: a.role,
        allocationPercent: a.allocationPercent,
        soleResource: ix.assigneesOf(p.id).length === 1,
      };
    })
    .sort((a, b) => a.brandName.localeCompare(b.brandName) || a.processName.localeCompare(b.processName));

  return {
    name: ix.name(employeeId),
    weeks,
    totals,
    leaves: ix.leavesOf(employeeId).map((l) => ({ id: l.id, fromDate: l.fromDate, toDate: l.toDate, type: l.type, note: l.note })),
    compOffCredits: credits.map((c) => ({ date: c.date, reason: c.reason })),
    assignments,
  };
}
export type EmployeeMonth = ReturnType<typeof employeeMonth>;
