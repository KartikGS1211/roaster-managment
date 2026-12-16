// Comp-off credits: working on a Sunday or public holiday earns a day off later
// (only when settings.compOffOnHolidayWork is true).

import { getWeekday } from "../dates";
import type { DateString, EntryStatus } from "../types";
import type { RosterPlan } from "./plan";
import type { Staffing } from "./staffing";

export type CompOffCredit = {
  employeeId: string;
  date: DateString;
  /** HOLIDAY wins when a holiday falls on a Sunday. */
  reason: "SUNDAY" | "HOLIDAY";
  /** The employee's processes that were open that day. */
  processIds: string[];
};

/** What the rule needs to know; satisfied by the generator's plan and by a saved roster alike. */
export type CompOffSource = {
  employeeIds: readonly string[];
  dates: readonly DateString[];
  status(employeeId: string, dateIndex: number): EntryStatus | null;
  /** The employee's processes; dateIndex lets one-day covers count only on their day. */
  processesOf(employeeId: string, dateIndex: number): string[];
  required(processId: string, dateIndex: number): number;
};

export function compOffCreditsFrom(
  source: CompOffSource,
  holidayDates: ReadonlySet<DateString>,
  enabled: boolean,
): CompOffCredit[] {
  if (!enabled) return [];
  const credits: CompOffCredit[] = [];

  for (const employeeId of source.employeeIds) {
    source.dates.forEach((date, i) => {
      const isHoliday = holidayDates.has(date);
      if (!isHoliday && getWeekday(date) !== 0) return;
      if (source.status(employeeId, i) !== "WORKING") return;

      const openProcesses = source.processesOf(employeeId, i).filter((pid) => source.required(pid, i) > 0);
      if (openProcesses.length === 0) return; // working, but for no process that was open

      credits.push({ employeeId, date, reason: isHoliday ? "HOLIDAY" : "SUNDAY", processIds: openProcesses });
    });
  }
  return credits;
}

/** The generator's entry point: same rule, read from the plan being built. */
export function compOffCredits(
  plan: RosterPlan,
  staffing: Staffing,
  holidayDates: ReadonlySet<DateString>,
  enabled: boolean,
): CompOffCredit[] {
  return compOffCreditsFrom(
    {
      employeeIds: plan.employeeIds,
      dates: plan.dates,
      status: (employeeId, i) => plan.status(employeeId, i),
      processesOf: (employeeId) => staffing.processesOf(employeeId),
      required: (processId, i) => staffing.required(processId, i),
    },
    holidayDates,
    enabled,
  );
}
