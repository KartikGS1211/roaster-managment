// Leave on a saved roster: save the Leave, change only that employee's leave days (no full
// regeneration), re-validate, and describe the impact. Also: regenerate just the affected weeks.

import type { PrismaClient } from "@/generated/prisma/client";
import type { LeaveInput } from "../admin/schemas";
import { formatDisplayDate } from "../dates";
import { conflict } from "../errors";
import { toDbDate } from "../loadRosterInput";
import { regenerateDates, weeksTouching } from "../scheduler/regenerate";
import type { DateString } from "../types";
import { editableRoster, rosterState } from "./edits";
import { leaveCellChanges, leaveImpact } from "./leave-impact";
import { getRosterWithIssues } from "./queries";

/** The roster weeks (Mon–Sun, clipped to the month) a date range touches, as from/to pairs. */
function weekRanges(month: string, from: DateString, to: DateString) {
  return weeksTouching(month, from, to).map((w) => ({ from: w[0], to: w.at(-1)! }));
}

export async function addLeaveToRoster(prisma: PrismaClient, rosterId: string, leave: LeaveInput) {
  const roster = await editableRoster(prisma, rosterId);
  const before = await getRosterWithIssues(prisma, rosterId);
  const employee = before.input.employees.find((e) => e.id === leave.employeeId);
  if (!employee || !before.entries.some((e) => e.employeeId === leave.employeeId)) {
    throw conflict("NOT_ON_ROSTER", "This employee is not on this roster.");
  }

  const overlapping = await prisma.leave.findFirst({
    where: {
      employeeId: leave.employeeId,
      fromDate: { lte: toDbDate(leave.toDate) },
      toDate: { gte: toDbDate(leave.fromDate) },
    },
  });
  if (overlapping) {
    throw conflict(
      "LEAVE_OVERLAPS",
      `${employee.name} already has ${overlapping.status.toLowerCase()} leave that overlaps these dates. Edit that leave on the Leaves page instead.`,
    );
  }

  // Only this employee's leave days change. Their edit history goes too (the leave now decides
  // these days, so Undo/Reset must not bring the old value back); every other edit is untouched.
  const changes = leaveCellChanges(leave, before.entries);
  const dates = changes.map((c) => toDbDate(c.date));
  const entryWhere = { rosterId, employeeId: leave.employeeId, date: { in: dates } };
  const [saved] = await prisma.$transaction([
    prisma.leave.create({
      data: {
        employeeId: leave.employeeId,
        fromDate: toDbDate(leave.fromDate),
        toDate: toDbDate(leave.toDate),
        type: leave.type,
        status: leave.status,
        note: leave.note ?? null,
      },
    }),
    prisma.rosterEdit.deleteMany({ where: { rosterId, entry: entryWhere } }),
    ...changes.map((c) =>
      prisma.rosterEntry.update({
        where: { rosterId_employeeId_date: { rosterId, employeeId: leave.employeeId, date: toDbDate(c.date) } },
        data: { status: c.to, isManual: false },
      }),
    ),
  ]);

  const state = await rosterState(
    prisma,
    rosterId,
    changes.map((c) => ({ employeeId: leave.employeeId, date: c.date })),
  );
  const after = await getRosterWithIssues(prisma, rosterId);
  const impact = leaveImpact({
    employeeId: leave.employeeId,
    employeeName: employee.name,
    leave,
    entries: after.entries,
    assignments: after.input.assignments,
    processes: after.input.processes,
    brands: after.input.brands,
    employees: after.input.employees,
    demand: after.input.demand,
    temporaryCovers: after.covers,
    issuesBefore: before.issues,
    issuesAfter: after.issues,
  });

  return {
    ...state,
    leaveId: saved.id,
    employeeId: leave.employeeId,
    changedDays: changes.length,
    replacedManualEdits: changes.filter((c) => c.wasManual).length,
    weeks: changes.length ? weekRanges(roster.month, leave.fromDate, leave.toDate) : [],
    impact,
  };
}

/**
 * Re-runs the generator for the weeks touching from..to, keeping manual cells and everything
 * outside those weeks. Refuses (changing nothing) if the result would add HARD issues.
 */
export async function regenerateWeeks(prisma: PrismaClient, rosterId: string, range: { from: DateString; to: DateString }) {
  const roster = await editableRoster(prisma, rosterId);
  const weeks = weekRanges(roster.month, range.from, range.to);
  if (weeks.length === 0) throw conflict("OUTSIDE_MONTH", `Those dates are not in ${roster.month}.`);

  const { entries, input } = await getRosterWithIssues(prisma, rosterId);
  const dates = new Set(weeksTouching(roster.month, range.from, range.to).flat());
  // Manual cells are locked by regenerateDates itself, from the saved entries.
  const result = regenerateDates({ ...input, lockedEntries: undefined }, entries, dates);
  const label = weeks.map((w) => `${formatDisplayDate(w.from)} – ${formatDisplayDate(w.to)}`).join(" and ");

  if (result.refused) {
    const state = await rosterState(prisma, rosterId, []);
    return {
      ...state,
      weeks,
      changedCells: 0,
      message:
        `Nothing changed: regenerating ${label} would not lower the HARD issues ` +
        `(${result.hardBefore} now, ${result.refused.hardAfter} after). The gaps there cannot be closed by moving weekly offs; ` +
        `try assigning a backup instead.`,
    };
  }

  await prisma.$transaction(
    result.changes.map((c) =>
      prisma.rosterEntry.update({
        where: { rosterId_employeeId_date: { rosterId, employeeId: c.employeeId, date: toDbDate(c.date) } },
        data: { status: c.to, isManual: false },
      }),
    ),
  );
  const state = await rosterState(prisma, rosterId, result.changes);
  const fixed = result.hardBefore - result.hardAfter;
  return {
    ...state,
    weeks,
    changedCells: result.changes.length,
    message:
      result.changes.length === 0
        ? `Regenerated ${label}: the generator found no better arrangement, so nothing changed.`
        : `Regenerated ${label}: ${result.changes.length} cell(s) changed, ${fixed > 0 ? `${fixed} HARD issue(s) fixed` : "no new HARD issues"}. Manual edits were kept.`,
  };
}
