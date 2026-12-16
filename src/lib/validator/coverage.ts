// PURE: client-coverage checks (HARD). One issue per process per date.

import { formatDisplayDate } from "../dates";
import type { Issue } from "../types";
import type { ValidationContext } from "./context";
import { isAre, joinNames, makeIssue, people, processLabel } from "./messages";

/**
 * An employee counts toward a process on a date only if they are WORKING, assigned to that
 * process (or covering it that day), and the process is open that day (required > 0).
 *
 * Gap types: LEAVE_VS_COVERAGE when an assigned employee is on approved leave that day,
 * otherwise NO_COVERAGE (nobody working) or UNDER_STAFFED (some, but too few).
 */
export function checkCoverage(ctx: ValidationContext): Issue[] {
  const issues: Issue[] = [];

  for (const processId of Object.keys(ctx.demand)) {
    const process = ctx.process(processId);
    const brand = ctx.brand(process.brandId);
    const label = processLabel(brand.name, process.name);
    const assigned = (ctx.assignmentsByProcess.get(processId) ?? []).map((a) => a.employeeId);

    for (const date of ctx.dates) {
      const required = ctx.required(processId, date);
      if (required <= 0) continue;

      const covering = ctx.coversOn(processId, date).filter((id) => !assigned.includes(id));
      const working = [...assigned, ...covering].filter((id) => ctx.status(id, date) === "WORKING");
      if (working.length >= required) continue;

      const onLeave = assigned.filter((id) => ctx.isOnApprovedLeave(id, date));
      const notWorking = assigned.filter((id) => !working.includes(id));
      const day = formatDisplayDate(date);

      const gap =
        working.length === 0
          ? `${label} has no coverage on ${day}.`
          : `${label} needs ${people(required)} on ${day} but only ${working.length} ${isAre(working.length)} working.`;

      let reason = "";
      if (onLeave.length > 0) {
        reason = ` ${joinNames(onLeave.map(ctx.employeeName))} ${isAre(onLeave.length)} on approved leave.`;
      } else if (assigned.length === 0) {
        reason = " No one is assigned to this process.";
      }

      issues.push(
        makeIssue({
          severity: "HARD",
          type: onLeave.length > 0 ? "LEAVE_VS_COVERAGE" : working.length === 0 ? "NO_COVERAGE" : "UNDER_STAFFED",
          processId,
          brandId: brand.id,
          date,
          // The people involved in the gap: on leave if any, otherwise everyone assigned but not working.
          employeeIds: onLeave.length > 0 ? onLeave : notWorking,
          message: gap + reason,
        }),
      );
    }
  }
  return issues;
}

/**
 * DOUBLE_BOOKED: a WORKING employee counts toward several open processes on one date and their
 * allocationPercent across those processes adds up to more than 100.
 */
export function checkDoubleBooking(ctx: ValidationContext): Issue[] {
  const issues: Issue[] = [];

  for (const employee of ctx.rosteredEmployees) {
    const assignments = ctx.assignmentsByEmployee.get(employee.id) ?? [];
    if (assignments.length < 2) continue;

    for (const date of ctx.dates) {
      if (ctx.status(employee.id, date) !== "WORKING") continue;
      const counted = assignments.filter((a) => ctx.required(a.processId, date) > 0);
      if (counted.length < 2) continue;

      const total = counted.reduce((sum, a) => sum + a.allocationPercent, 0);
      if (total <= 100) continue;

      const parts = counted.map((a) => {
        const process = ctx.process(a.processId);
        return `${processLabel(ctx.brand(process.brandId).name, process.name)} ${a.allocationPercent}%`;
      });
      issues.push(
        makeIssue({
          severity: "HARD",
          type: "DOUBLE_BOOKED",
          date,
          employeeIds: [employee.id],
          message: `${employee.name} is booked for ${total}% on ${formatDisplayDate(date)}: ${joinNames(parts)}. The total should be 100% or less.`,
        }),
      );
    }
  }
  return issues;
}
