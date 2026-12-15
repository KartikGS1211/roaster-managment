// PURE: builds a month's roster, then validates it. Never hides a gap it could not fix
// (AGENTS.md rules 1, 4, 5). Inputs are not mutated; the same input always gives the same output.

import { getDatesInMonth, getWeeksInMonth, isDateInRange } from "../dates";
import type {
  Assignment,
  Brand,
  Demand,
  Employee,
  Holiday,
  Issue,
  Leave,
  MonthString,
  Process,
  RosterEntry,
  SettingsConfig,
} from "../types";
import { validateRoster } from "../validator/validate";
import { compOffCredits, type CompOffCredit } from "./comp-off";
import { RosterPlan } from "./plan";
import { repairCoverage, type RepairChange } from "./repair";
import { buildStaffing } from "./staffing";
import { assignWeeklyOffs, orderByConstraint } from "./weekly-offs";

export type GenerateRosterInput = {
  month: MonthString;
  employees: Employee[];
  assignments: Assignment[];
  processes: Process[];
  /** Needed for the validator's plain-English messages ("Chai Tales (CS) …"). */
  brands: Brand[];
  demand: Demand;
  holidays: Holiday[];
  leaves: Leave[];
  settings: SettingsConfig;
  /** Manual edits. Kept exactly as given and never changed by the generator. */
  lockedEntries?: RosterEntry[];
};

export type GenerateRosterResult = {
  entries: RosterEntry[];
  /** Everything still wrong after repair, from validateRoster. */
  issues: Issue[];
  /** Sundays/holidays worked on an open process (empty when compOffOnHolidayWork is false). */
  compOffCredits: CompOffCredit[];
  /** Weekly offs the repair pass moved, in order. */
  repairs: RepairChange[];
};

const MAX_REPAIR_ITERATIONS = 200;

export function generateRoster(input: GenerateRosterInput): GenerateRosterResult {
  const dates = getDatesInMonth(input.month);
  const weeks = getWeeksInMonth(input.month).map((week) => week.map((d) => dates.indexOf(d)));

  // Sort everything by id so the result never depends on input order.
  const employees = input.employees.filter((e) => e.active).sort((a, b) => a.id.localeCompare(b.id));
  const activeIds = new Set(employees.map((e) => e.id));
  const assignments = input.assignments.filter((a) => activeIds.has(a.employeeId));
  const staffing = buildStaffing(assignments, input.processes, input.demand, dates);
  const holidayDates = new Set(input.holidays.map((h) => h.date));

  // Step 1 - Initialize: every active employee gets a (still undecided) cell for every date.
  const plan = new RosterPlan(
    employees.map((e) => e.id),
    dates,
  );

  // Step 2 - Lock fixed states. Manual edits first (they win), then approved leave on the
  // remaining days: LEAVE, or COMP_OFF for comp-off leave. Locked cells never change again.
  for (const entry of input.lockedEntries ?? []) {
    if (!activeIds.has(entry.employeeId)) {
      throw new Error(`Locked entry for ${entry.employeeId} on ${entry.date}: not an active employee`);
    }
    plan.set(entry.employeeId, plan.indexOf(entry.date), entry.status, { lock: true, manual: true });
  }
  for (const leave of input.leaves) {
    if (leave.status !== "APPROVED" || !activeIds.has(leave.employeeId)) continue;
    dates.forEach((date, i) => {
      if (!isDateInRange(date, leave.fromDate, leave.toDate) || plan.isLocked(leave.employeeId, i)) return;
      plan.set(leave.employeeId, i, leave.type === "COMP_OFF" ? "COMP_OFF" : "LEAVE", { lock: true });
    });
  }

  // Step 3 - Holidays: HOLIDAY only if every process the employee is assigned to is closed
  // that day. Otherwise they stay available (someone has to cover an ALL_365 process).
  for (const employee of employees) {
    dates.forEach((date, i) => {
      if (!holidayDates.has(date) || plan.status(employee.id, i) !== null) return;
      const allClosed = staffing.processesOf(employee.id).every((pid) => staffing.required(pid, i) === 0);
      if (allClosed) plan.set(employee.id, i, "HOLIDAY");
    });
  }

  // Step 4 - Most constrained employees choose their weekly offs first.
  const ordered = orderByConstraint(employees, plan, staffing);

  // Step 5 - Weekly offs, chosen by slack (see weekly-offs.ts for the full ranking).
  assignWeeklyOffs(ordered, plan, staffing, weeks);

  // Step 6 - Everything still undecided is a working day.
  for (const employee of employees) {
    dates.forEach((_, i) => {
      if (plan.status(employee.id, i) === null) plan.set(employee.id, i, "WORKING");
    });
  }

  // Step 7 - Repair pass: move weekly offs to close HARD coverage gaps, re-validating each change.
  const validate = (p: RosterPlan) =>
    validateRoster({
      month: input.month,
      employees,
      assignments,
      processes: input.processes,
      brands: input.brands,
      demand: input.demand,
      entries: p.toEntries(),
      leaves: input.leaves.filter((l) => activeIds.has(l.employeeId)),
      settings: input.settings,
    });
  const repaired = repairCoverage({ plan, staffing, weeks, validate, maxIterations: MAX_REPAIR_ITERATIONS });

  // Step 8 - Return the final roster and EVERY remaining issue. Nothing is hidden.
  return {
    entries: repaired.plan.toEntries(),
    issues: repaired.issues,
    compOffCredits: compOffCredits(repaired.plan, staffing, holidayDates, input.settings.compOffOnHolidayWork),
    repairs: repaired.changes,
  };
}
