// Test builders for validator tests. December 2025: Monday the 1st.
// Saturdays 6, 13, 20, 27 · Sundays 7, 14, 21, 28 · full Mon–Sun weeks: 1–7, 8–14, 15–21, 22–28 (29–31 partial).

import { getDatesInMonth, getWeekday } from "@/lib/dates";
import { buildDemand } from "@/lib/scheduler/demand";
import { validateRoster } from "@/lib/validator/validate";
import type {
  Assignment,
  Brand,
  CalendarType,
  CoverageRule,
  DateString,
  Employee,
  EntryStatus,
  Holiday,
  Leave,
  Process,
  RosterEntry,
  SettingsConfig,
} from "@/lib/types";

export const MONTH = "2025-12";
export const DATES = getDatesInMonth(MONTH);

export const SETTINGS: SettingsConfig = { weeklyOffsPerWeek: 1, maxConsecutiveWorkDays: 6, compOffOnHolidayWork: true };

export function employee(id: string, name: string, overrides: Partial<Employee> = {}): Employee {
  return {
    id,
    name,
    podId: "pod1",
    isPodLead: false,
    active: true,
    maxConsecutiveWorkDays: 6,
    weeklyOffsPerWeek: 1,
    preferredOffDays: [],
    preferenceStrength: 1,
    ...overrides,
  };
}

/** Limits loose enough that only coverage is being tested. */
export const NO_LIMITS: Partial<Employee> = { maxConsecutiveWorkDays: 31, weeklyOffsPerWeek: 0 };

export const brand = (id: string, name: string): Brand => ({ id, name, active: true });

export function process(id: string, brandId: string, name: string, calendarType: CalendarType, minStaffDefault = 1): Process {
  return { id, brandId, name, calendarType, minStaffDefault };
}

export function assign(employeeId: string, processId: string, allocationPercent = 100): Assignment {
  return { id: `${employeeId}-${processId}`, employeeId, processId, role: "PRIMARY", allocationPercent };
}

export function saturdayRule(processId: string, minStaff: number): CoverageRule {
  return { id: `rule-${processId}-sat`, processId, dayOfWeek: 6, date: null, minStaff };
}

export function approvedLeave(employeeId: string, fromDate: DateString, toDate = fromDate): Leave {
  return { id: `leave-${employeeId}-${fromDate}`, employeeId, fromDate, toDate, type: "PLANNED", status: "APPROVED", note: null };
}

/** One entry per day of the month, status chosen by `pick`. */
export function schedule(employeeId: string, pick: (date: DateString) => EntryStatus): RosterEntry[] {
  return DATES.map((date) => ({ employeeId, date, status: pick(date), isManual: false }));
}

export const workAll = (): EntryStatus => "WORKING";
/** Off on the given weekday every week, working otherwise. */
export const offOn = (weekday: number) => (date: DateString): EntryStatus =>
  getWeekday(date) === weekday ? "WEEKLY_OFF" : "WORKING";

/** Overrides specific dates of a base pattern. */
export const except =
  (base: (date: DateString) => EntryStatus, overrides: Record<DateString, EntryStatus>) =>
  (date: DateString): EntryStatus =>
    overrides[date] ?? base(date);

export type Scenario = {
  employees: Employee[];
  brands?: Brand[];
  processes?: Process[];
  assignments?: Assignment[];
  coverageRules?: CoverageRule[];
  holidays?: Holiday[];
  entries: RosterEntry[];
  leaves?: Leave[];
};

/** Builds demand from the scenario's processes and runs the validator. */
export function validate(s: Scenario) {
  const processes = s.processes ?? [];
  const demand = buildDemand({ processes, coverageRules: s.coverageRules ?? [], holidays: s.holidays ?? [], month: MONTH });
  return validateRoster({
    month: MONTH,
    employees: s.employees,
    assignments: s.assignments ?? [],
    processes,
    brands: s.brands ?? [],
    demand,
    entries: s.entries,
    leaves: s.leaves ?? [],
    settings: SETTINGS,
  });
}
