// Comp-off credits: working on a Sunday or public holiday earns a day off later
// (only when settings.compOffOnHolidayWork is true).

import { getWeekday } from "../dates";
import type { DateString } from "../types";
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

export function compOffCredits(
  plan: RosterPlan,
  staffing: Staffing,
  holidayDates: ReadonlySet<DateString>,
  enabled: boolean,
): CompOffCredit[] {
  if (!enabled) return [];
  const credits: CompOffCredit[] = [];

  for (const employeeId of plan.employeeIds) {
    plan.dates.forEach((date, i) => {
      const isHoliday = holidayDates.has(date);
      if (!isHoliday && getWeekday(date) !== 0) return;
      if (plan.status(employeeId, i) !== "WORKING") return;

      const openProcesses = staffing.processesOf(employeeId).filter((pid) => staffing.required(pid, i) > 0);
      if (openProcesses.length === 0) return; // working, but for no process that was open

      credits.push({ employeeId, date, reason: isHoliday ? "HOLIDAY" : "SUNDAY", processIds: openProcesses });
    });
  }
  return credits;
}
