// PURE: turns each process's operating calendar + coverage rules into a daily staff requirement.
// No database access, no side effects (AGENTS.md rule 1).

import { getDatesInMonth, getWeekday } from "../dates";
import type { CalendarType, CoverageRule, DateString, Demand, Holiday, MonthString, Process } from "../types";

export type BuildDemandInput = {
  processes: Process[];
  coverageRules: CoverageRule[];
  holidays: Holiday[];
  month: MonthString;
};

/** One process's rules, indexed for lookup. */
type RuleIndex = { byDate: Map<DateString, number>; byWeekday: Map<number, number> };

/**
 * Required staff per process per date of the month. 0 means the process is closed that day.
 *
 * - The calendar type decides whether a day is open; coverage rules only set the count on open days.
 * - CUSTOM processes are the exception: they are open only where a rule applies.
 * - Count on an open day: date rule > weekday rule > process.minStaffDefault.
 * - A rule with minStaff 0 closes the process that day.
 */
export function buildDemand({ processes, coverageRules, holidays, month }: BuildDemandInput): Demand {
  const dates = getDatesInMonth(month);
  const holidaySet = new Set(holidays.map((h) => h.date));
  const rulesByProcess = indexRules(coverageRules);

  const demand: Demand = {};
  for (const process of processes) {
    const rules = rulesByProcess.get(process.id) ?? { byDate: new Map(), byWeekday: new Map() };
    demand[process.id] = {};
    for (const date of dates) {
      demand[process.id][date] = requiredStaff(process, rules, date, holidaySet.has(date));
    }
  }
  return demand;
}

/** True when the process needs at least one person on that date. */
export function isProcessOpen(demand: Demand, processId: string, date: DateString): boolean {
  const required = demand[processId]?.[date];
  if (required === undefined) {
    throw new Error(`No demand for process "${processId}" on ${date}: it is not part of this month's demand`);
  }
  return required > 0;
}

function requiredStaff(process: Process, rules: RuleIndex, date: DateString, isHoliday: boolean): number {
  const weekday = getWeekday(date);
  const ruleCount = rules.byDate.get(date) ?? rules.byWeekday.get(weekday);

  if (process.calendarType === "CUSTOM") return ruleCount ?? 0;
  if (!isOpenByCalendar(process.calendarType, weekday === 0, isHoliday)) return 0;
  return ruleCount ?? process.minStaffDefault;
}

function isOpenByCalendar(calendarType: Exclude<CalendarType, "CUSTOM">, isSunday: boolean, isHoliday: boolean) {
  switch (calendarType) {
    case "ALL_365":
      return true;
    case "ALL_EXCEPT_HOLIDAYS":
      return !isHoliday;
    case "OFF_SUN_AND_HOLIDAYS":
      return !isSunday && !isHoliday;
  }
}

/** Groups rules by process, rejecting malformed or conflicting rules instead of guessing. */
function indexRules(coverageRules: CoverageRule[]): Map<string, RuleIndex> {
  const index = new Map<string, RuleIndex>();
  for (const rule of coverageRules) {
    if ((rule.date === null) === (rule.dayOfWeek === null)) {
      throw new Error(`Coverage rule ${rule.id} must set exactly one of "date" or "dayOfWeek"`);
    }
    if (!Number.isInteger(rule.minStaff) || rule.minStaff < 0) {
      throw new Error(`Coverage rule ${rule.id} has invalid minStaff ${rule.minStaff}; expected a whole number ≥ 0`);
    }

    const entry = index.get(rule.processId) ?? { byDate: new Map(), byWeekday: new Map() };
    index.set(rule.processId, entry);

    if (rule.date !== null) {
      if (entry.byDate.has(rule.date)) throw duplicateRule(rule.processId, `date ${rule.date}`);
      entry.byDate.set(rule.date, rule.minStaff);
    } else {
      if (entry.byWeekday.has(rule.dayOfWeek!)) throw duplicateRule(rule.processId, `weekday ${rule.dayOfWeek}`);
      entry.byWeekday.set(rule.dayOfWeek!, rule.minStaff);
    }
  }
  return index;
}

function duplicateRule(processId: string, what: string): Error {
  return new Error(`Process ${processId} has two coverage rules for ${what}; keep only one`);
}
