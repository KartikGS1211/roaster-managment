// Steps 4 and 5: order employees by how constrained they are, then give each their weekly offs.

import { getWeekday } from "../dates";
import type { Employee } from "../types";
import type { RosterPlan } from "./plan";
import { overflowAfter } from "./runs";
import { daySlack, type Staffing } from "./staffing";

// ── Step 4 ──

/**
 * Most constrained first:
 *   1. the only assignee on some process (nobody can cover for them),
 *   2. assigned to an ALL_365 process (no closed days to rest on),
 *   3. less total slack across the month,
 *   then by id so the order is deterministic.
 */
export function orderByConstraint(employees: Employee[], plan: RosterPlan, staffing: Staffing): Employee[] {
  const score = (e: Employee) => {
    const processes = staffing.processesOf(e.id);
    let totalSlack = processes.length === 0 ? Infinity : 0;
    for (let i = 0; i < plan.dates.length; i++) {
      const { slack } = daySlack(plan, staffing, e.id, i);
      if (Number.isFinite(slack)) totalSlack += slack;
    }
    return {
      sole: processes.some((pid) => staffing.assignees(pid).length === 1),
      on365: processes.some((pid) => staffing.processById.get(pid)?.calendarType === "ALL_365"),
      totalSlack,
    };
  };
  const scores = new Map(employees.map((e) => [e.id, score(e)]));
  return [...employees].sort((a, b) => {
    const sa = scores.get(a.id)!;
    const sb = scores.get(b.id)!;
    return (
      Number(sb.sole) - Number(sa.sole) ||
      Number(sb.on365) - Number(sa.on365) ||
      compareNumbers(sa.totalSlack, sb.totalSlack) ||
      a.id.localeCompare(b.id)
    );
  });
}

// ── Step 5 ──

/** weeks: date indexes grouped Monday–Sunday (edge weeks may be partial). */
export function assignWeeklyOffs(ordered: Employee[], plan: RosterPlan, staffing: Staffing, weeks: number[][]) {
  const offsOnDay = plan.dates.map(() => 0); // weekly offs already given per day, for spreading

  for (const employee of ordered) {
    const quotas = weeks.map((week) => weekQuota(employee, week, plan, staffing));

    weeks.forEach((week, w) => {
      while (quotas[w] > 0) {
        // Never place a weekly off on a locked, holiday, leave or already-off day.
        const candidates = week.filter((i) => !plan.isLocked(employee.id, i) && plan.status(employee.id, i) === null);
        if (candidates.length === 0) break; // nothing left to give; the validator reports NO_WEEKLY_OFF
        quotas[w]--;

        const remaining = weeks.slice(w).map((wk, k) => ({ week: wk, count: quotas[w + k] }));
        const ranked = candidates
          .map((i) => ({ i, key: rankKey(employee, i, plan, staffing, remaining, offsOnDay) }))
          .sort((a, b) => compareKeys(a.key, b.key));

        const best = ranked[0].i;
        plan.set(employee.id, best, "WEEKLY_OFF");
        offsOnDay[best]++;
      }
    });
  }
}

/**
 * How many weekly offs to give in this week:
 * - full week: the employee's weeklyOffsPerWeek, minus WEEKLY_OFFs already locked in;
 * - partial week at the month's edge: proportional to its length (a 4–6 day stub gets one),
 *   or one if some day is closed for all of the employee's processes (so they aren't "working" on a closed day).
 */
function weekQuota(employee: Employee, week: number[], plan: RosterPlan, staffing: Staffing): number {
  const perWeek = employee.weeklyOffsPerWeek;
  const alreadyOff = week.filter((i) => plan.status(employee.id, i) === "WEEKLY_OFF").length;
  if (week.length === 7) return Math.max(0, perWeek - alreadyOff);

  const proportional = Math.round((perWeek * week.length) / 7);
  const hasFreeDay = week.some((i) => plan.status(employee.id, i) === null && daySlack(plan, staffing, employee.id, i).free);
  const quota = Math.min(perWeek, Math.max(proportional, hasFreeDay ? 1 : 0));
  return Math.max(0, quota - alreadyOff);
}

/**
 * Ranking of a candidate day (lower sorts first):
 *   1. keeps every working stretch within maxConsecutiveWorkDays (looking ahead to later weeks),
 *   2. a free day (all the employee's processes closed) — the best choice,
 *   3. a day where the employee can be spared (slack ≥ 1) — highest slack first;
 *      otherwise the day of lowest impact: fewest processes left short, then smallest shortfall,
 *   4. tie-breaker: one of the employee's preferred off weekdays,
 *   5. tie-breaker: fewer people already off that day (spreads offs across the week),
 *   6. tie-breaker: later in the week (leaves more room before the next weekly off).
 */
function rankKey(
  employee: Employee,
  i: number,
  plan: RosterPlan,
  staffing: Staffing,
  remaining: { week: number[]; count: number }[],
  offsOnDay: number[],
): number[] {
  const off = plan.dates.map((_, j) => plan.isOff(employee.id, j));
  off[i] = true;
  const blocked = (j: number) => plan.isLocked(employee.id, j) || plan.status(employee.id, j) !== null;
  const overflow = overflowAfter(off, blocked, remaining, employee.maxConsecutiveWorkDays);

  const { free, slack, short } = daySlack(plan, staffing, employee.id, i);
  const spareable = slack >= 1;
  const preferred = employee.preferredOffDays.includes(getWeekday(plan.dates[i]));
  return [overflow, free ? 0 : 1, spareable ? 0 : 1, short, -slack, preferred ? 0 : 1, offsOnDay[i], -i];
}

function compareKeys(a: number[], b: number[]): number {
  for (let k = 0; k < a.length; k++) {
    const c = compareNumbers(a[k], b[k]);
    if (c !== 0) return c;
  }
  return 0;
}

/** Like a - b, but safe with Infinity. */
function compareNumbers(a: number, b: number): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
