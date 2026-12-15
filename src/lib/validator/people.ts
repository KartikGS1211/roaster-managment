// PURE: per-employee checks — working-time limits (HARD) and preferences (SOFT).

import { formatDisplayDate, getWeekday, getWeeksInMonth } from "../dates";
import type { DateString, Employee, Issue } from "../types";
import type { ValidationContext } from "./context";
import { makeIssue, weekdayPlural } from "./messages";

/** MAX_CONSECUTIVE_DAYS: one issue per run of WORKING days that is longer than the employee's limit. */
export function checkConsecutiveDays(ctx: ValidationContext): Issue[] {
  const issues: Issue[] = [];

  for (const employee of ctx.rosteredEmployees) {
    let run: DateString[] = [];
    const flush = () => {
      if (run.length > employee.maxConsecutiveWorkDays) issues.push(consecutiveIssue(employee, run));
      run = [];
    };
    for (const date of ctx.dates) {
      if (ctx.status(employee.id, date) === "WORKING") run.push(date);
      else flush();
    }
    flush();
  }
  return issues;
}

function consecutiveIssue(employee: Employee, run: DateString[]): Issue {
  const limit = employee.maxConsecutiveWorkDays;
  return makeIssue({
    severity: "HARD",
    type: "MAX_CONSECUTIVE_DAYS",
    // The first day over the limit: giving that day off is the most direct fix.
    date: run[limit],
    employeeIds: [employee.id],
    message:
      `${employee.name} works ${run.length} days in a row ` +
      `(${formatDisplayDate(run[0])} – ${formatDisplayDate(run.at(-1)!)}); the limit is ${limit}.`,
  });
}

/** NO_WEEKLY_OFF: complete Monday–Sunday weeks with fewer WEEKLY_OFF days than required. Partial weeks are skipped. */
export function checkWeeklyOffs(ctx: ValidationContext): Issue[] {
  const fullWeeks = getWeeksInMonth(ctx.month).filter((week) => week.length === 7);
  const issues: Issue[] = [];

  for (const employee of ctx.rosteredEmployees) {
    const needed = employee.weeklyOffsPerWeek;
    for (const week of fullWeeks) {
      const offs = week.filter((date) => ctx.status(employee.id, date) === "WEEKLY_OFF").length;
      if (offs >= needed) continue;

      const range = `${formatDisplayDate(week[0])} – ${formatDisplayDate(week[6])}`;
      const has = offs === 0 ? "has no weekly off" : `has only ${offs} weekly ${offs === 1 ? "off" : "offs"}`;
      issues.push(
        makeIssue({
          severity: "HARD",
          type: "NO_WEEKLY_OFF",
          date: week[0],
          employeeIds: [employee.id],
          message: `${employee.name} ${has} in the week ${range} (needs ${needed}).`,
        }),
      );
    }
  }
  return issues;
}

/** PREFERENCE_VIOLATED (SOFT): an employee is WORKING on one of their preferred off weekdays. */
export function checkPreferences(ctx: ValidationContext): Issue[] {
  const issues: Issue[] = [];

  for (const employee of ctx.rosteredEmployees) {
    if (employee.preferredOffDays.length === 0) continue;
    for (const date of ctx.dates) {
      const weekday = getWeekday(date);
      if (ctx.status(employee.id, date) !== "WORKING" || !employee.preferredOffDays.includes(weekday)) continue;
      issues.push(
        makeIssue({
          severity: "SOFT",
          type: "PREFERENCE_VIOLATED",
          date,
          employeeIds: [employee.id],
          message: `${employee.name} prefers ${weekdayPlural(weekday)} off but is working on ${formatDisplayDate(date)}.`,
        }),
      );
    }
  }
  return issues;
}
