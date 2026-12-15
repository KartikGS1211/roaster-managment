// Helpers for generator tests. Builders are shared with the validator tests.

import { getWeeksInMonth } from "@/lib/dates";
import { buildDemand } from "@/lib/scheduler/demand";
import { generateRoster } from "@/lib/scheduler/generate";
import type { Assignment, Brand, CoverageRule, Employee, Holiday, Leave, Process, RosterEntry, SettingsConfig } from "@/lib/types";
import { SETTINGS } from "../validator/fixtures";

export type GenScenario = {
  month?: string;
  employees: Employee[];
  brands: Brand[];
  processes: Process[];
  assignments: Assignment[];
  coverageRules?: CoverageRule[];
  holidays?: Holiday[];
  leaves?: Leave[];
  lockedEntries?: RosterEntry[];
  settings?: Partial<SettingsConfig>;
};

export function gen(s: GenScenario) {
  const month = s.month ?? "2025-12";
  const holidays = s.holidays ?? [];
  return generateRoster({
    month,
    employees: s.employees,
    assignments: s.assignments,
    processes: s.processes,
    brands: s.brands,
    demand: buildDemand({ processes: s.processes, coverageRules: s.coverageRules ?? [], holidays, month }),
    holidays,
    leaves: s.leaves ?? [],
    settings: { ...SETTINGS, ...s.settings },
    lockedEntries: s.lockedEntries,
  });
}

/** Dates on which the employee has the given status. */
export function datesWith(entries: RosterEntry[], employeeId: string, status: RosterEntry["status"]): string[] {
  return entries.filter((e) => e.employeeId === employeeId && e.status === status).map((e) => e.date);
}

export function fullWeeks(month: string): string[][] {
  return getWeeksInMonth(month).filter((w) => w.length === 7);
}

export function holiday(date: string, name = "Holiday"): Holiday {
  return { id: `h-${date}`, date, name };
}
