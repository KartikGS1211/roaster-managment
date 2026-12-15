// Step 7: try to close HARD coverage gaps by moving weekly offs within the same week.

import type { AssignmentRole, DateString, Issue, IssueType } from "../types";
import type { RosterPlan } from "./plan";
import { availableCount, type Staffing } from "./staffing";

const COVERAGE_TYPES: ReadonlySet<IssueType> = new Set<IssueType>(["NO_COVERAGE", "UNDER_STAFFED", "LEAVE_VS_COVERAGE"]);

/** A change the repair pass made, for the UI to show ("moved Rohan's weekly off from … to …"). */
export type RepairChange = {
  employeeId: string;
  role: AssignmentRole;
  /** The gap date: the employee now works here. */
  from: DateString;
  /** Where the weekly off moved to (same week). */
  to: DateString;
  /** The issue this change fixed. */
  issueId: string;
};

type RepairInput = {
  plan: RosterPlan;
  staffing: Staffing;
  weeks: number[][];
  validate: (plan: RosterPlan) => Issue[];
  maxIterations: number;
};

/**
 * For each HARD coverage issue (in order) try:
 *   (a) a PRIMARY assignee who has a weekly off that day: move it to another day of the same week;
 *   (b) a BACKUP assignee who has a weekly off that day: same move. A WORKING backup counts
 *       toward coverage, so "using the backup" means having them work that day.
 * Each candidate move is re-validated; the best move is kept only if it lowers the number of
 * HARD issues. Stops after maxIterations changes, or when no move improves anything.
 * Unfixable gaps are left in place and stay in the issue list.
 */
export function repairCoverage({ plan, staffing, weeks, validate, maxIterations }: RepairInput) {
  let current = plan;
  let issues = validate(current);
  const changes: RepairChange[] = [];

  for (let iteration = 0; iteration < maxIterations; iteration++) {
    const step = findImprovingMove(current, issues, staffing, weeks, validate);
    if (!step) break;
    current = step.plan;
    issues = step.issues;
    changes.push(step.change);
  }
  return { plan: current, issues, changes };
}

function findImprovingMove(
  plan: RosterPlan,
  issues: Issue[],
  staffing: Staffing,
  weeks: number[][],
  validate: (plan: RosterPlan) => Issue[],
) {
  const hardNow = countHard(issues);
  const tried = new Set<string>(); // the same move can fix several issues (e.g. CS, ACC, NDR on one day)

  for (const issue of issues) {
    if (issue.severity !== "HARD" || !COVERAGE_TYPES.has(issue.type) || !issue.processId || !issue.date) continue;
    const gap = plan.indexOf(issue.date);
    const week = weeks.find((w) => w.includes(gap))!;

    for (const role of ["PRIMARY", "BACKUP"] as const) {
      let best: { plan: RosterPlan; issues: Issue[]; change: RepairChange } | null = null;

      for (const employeeId of staffing.assigneesWithRole(issue.processId, role)) {
        if (!plan.hasEmployee(employeeId)) continue;
        if (plan.status(employeeId, gap) !== "WEEKLY_OFF" || plan.isLocked(employeeId, gap)) continue;

        for (const target of week) {
          if (target === gap || plan.isLocked(employeeId, target) || plan.status(employeeId, target) !== "WORKING") continue;
          const key = `${employeeId}|${gap}|${target}`;
          if (tried.has(key)) continue;
          tried.add(key);
          // Cheap pre-check before a full re-validation: skip moves that only shift a gap elsewhere.
          if (coverageGain(plan, staffing, employeeId, gap, target) <= 0) continue;

          const next = plan.clone();
          next.set(employeeId, gap, "WORKING");
          next.set(employeeId, target, "WEEKLY_OFF");
          const nextIssues = validate(next);
          if (!best || isBetter(nextIssues, best.issues)) {
            const change = { employeeId, role, from: plan.dates[gap], to: plan.dates[target], issueId: issue.id };
            best = { plan: next, issues: nextIssues, change };
          }
        }
      }
      if (best && countHard(best.issues) < hardNow) return best;
    }
  }
  return null;
}

/**
 * Coverage gaps the move would close on the gap day minus gaps it would open on the target day,
 * across the employee's processes. Only moves with a positive gain are worth validating.
 */
function coverageGain(plan: RosterPlan, staffing: Staffing, employeeId: string, gap: number, target: number): number {
  let gain = 0;
  for (const pid of staffing.processesOf(employeeId)) {
    const needAtGap = staffing.required(pid, gap);
    const haveAtGap = availableCount(plan, staffing, pid, gap); // employee is off here now
    if (needAtGap > 0 && haveAtGap < needAtGap && haveAtGap + 1 >= needAtGap) gain++;

    const needAtTarget = staffing.required(pid, target);
    const haveAtTarget = availableCount(plan, staffing, pid, target); // employee is working here now
    if (needAtTarget > 0 && haveAtTarget >= needAtTarget && haveAtTarget - 1 < needAtTarget) gain--;
  }
  return gain;
}

function countHard(issues: Issue[]): number {
  return issues.filter((i) => i.severity === "HARD").length;
}

/** Fewer HARD issues wins; on a tie, fewer issues overall. */
function isBetter(a: Issue[], b: Issue[]): boolean {
  const ha = countHard(a);
  const hb = countHard(b);
  return ha !== hb ? ha < hb : a.length < b.length;
}
