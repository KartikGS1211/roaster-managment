// Who is assigned where, and how much "slack" a process has on a day.

import type { Assignment, AssignmentRole, Demand, Process } from "../types";
import type { RosterPlan } from "./plan";

export type Staffing = {
  processById: Map<string, Process>;
  /** All assignees of a process (any role), sorted by employee id. */
  assignees(processId: string): string[];
  /** Assignees of a process with a given role, sorted by employee id. */
  assigneesWithRole(processId: string, role: AssignmentRole): string[];
  /** Every process an employee is assigned to (any role), sorted. */
  processesOf(employeeId: string): string[];
  required(processId: string, dateIndex: number): number;
};

export function buildStaffing(
  assignments: Assignment[],
  processes: Process[],
  demand: Demand,
  dates: readonly string[],
): Staffing {
  const processById = new Map(processes.map((p) => [p.id, p]));
  const byProcess = new Map<string, Assignment[]>();
  const byEmployee = new Map<string, string[]>();
  for (const a of [...assignments].sort((x, y) => x.employeeId.localeCompare(y.employeeId))) {
    byProcess.set(a.processId, [...(byProcess.get(a.processId) ?? []), a]);
    byEmployee.set(a.employeeId, [...(byEmployee.get(a.employeeId) ?? []), a.processId].sort());
  }

  return {
    processById,
    assignees: (pid) => (byProcess.get(pid) ?? []).map((a) => a.employeeId),
    assigneesWithRole: (pid, role) => (byProcess.get(pid) ?? []).filter((a) => a.role === role).map((a) => a.employeeId),
    processesOf: (eid) => byEmployee.get(eid) ?? [],
    required: (pid, i) => demand[pid]?.[dates[i]] ?? 0,
  };
}

export type DaySlack = {
  /** All of the employee's processes are closed that day: a free weekly off. */
  free: boolean;
  /**
   * min over the employee's open processes of (available assignees − required).
   * Counts the employee themself while they are available, so slack ≥ 1 means "can be spared".
   * Infinity when no process needs them that day.
   */
  slack: number;
  /** Impact: how many of the employee's open processes would be short-staffed without them. */
  short: number;
};

export function daySlack(plan: RosterPlan, staffing: Staffing, employeeId: string, i: number): DaySlack {
  const processes = staffing.processesOf(employeeId);
  const open = processes.filter((pid) => staffing.required(pid, i) > 0);
  if (open.length === 0) return { free: processes.length > 0, slack: Infinity, short: 0 };

  let slack = Infinity;
  let short = 0;
  for (const pid of open) {
    const s = availableCount(plan, staffing, pid, i) - staffing.required(pid, i);
    slack = Math.min(slack, s);
    if (s < 1) short++;
  }
  return { free: false, slack, short };
}

/** Assignees of a process (any role) who are rostered and not off on day i. */
export function availableCount(plan: RosterPlan, staffing: Staffing, processId: string, i: number): number {
  return staffing.assignees(processId).filter((eid) => plan.hasEmployee(eid) && plan.isAvailable(eid, i)).length;
}
