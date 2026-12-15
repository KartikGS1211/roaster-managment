// Step 7 in isolation: hand-built rosters with gaps the repair pass should (or should not) fix.
import { describe, expect, it } from "vitest";
import { getDatesInMonth, getWeekday, getWeeksInMonth } from "@/lib/dates";
import { buildDemand } from "@/lib/scheduler/demand";
import { RosterPlan } from "@/lib/scheduler/plan";
import { repairCoverage } from "@/lib/scheduler/repair";
import { buildStaffing } from "@/lib/scheduler/staffing";
import type { Assignment, Employee } from "@/lib/types";
import { validateRoster } from "@/lib/validator/validate";
import { assign, brand, employee, process, SETTINGS } from "../validator/fixtures";

const MONTH = "2025-12";
const dates = getDatesInMonth(MONTH);
const weeks = getWeeksInMonth(MONTH).map((w) => w.map((d) => dates.indexOf(d)));
const brands = [brand("b-chai", "Chai Tales")];
const processes = [process("p-cs", "b-chai", "CS", "ALL_365")];
const demand = buildDemand({ processes, coverageRules: [], holidays: [], month: MONTH });

/** Everyone works except on the given weekday each week. */
function planWithOffs(employees: Employee[], offWeekday: Record<string, number>): RosterPlan {
  const plan = new RosterPlan(
    employees.map((e) => e.id),
    dates,
  );
  for (const e of employees) {
    dates.forEach((d, i) => plan.set(e.id, i, getWeekday(d) === offWeekday[e.id] ? "WEEKLY_OFF" : "WORKING"));
  }
  return plan;
}

function run(employees: Employee[], assignments: Assignment[], plan: RosterPlan) {
  const staffing = buildStaffing(assignments, processes, demand, dates);
  const validate = (p: RosterPlan) =>
    validateRoster({ month: MONTH, employees, assignments, processes, brands, demand, entries: p.toEntries(), leaves: [], settings: SETTINGS });
  return { before: validate(plan), ...repairCoverage({ plan, staffing, weeks, validate, maxIterations: 200 }) };
}

describe("repairCoverage", () => {
  it("moves weekly offs to close gaps: the PRIMARY when possible, otherwise the BACKUP", () => {
    // Both are off every Sunday: Chai Tales CS is uncovered on all four Sundays.
    // Weeks 1–3: Rohan cannot move (an earlier day off makes a 7+ day stretch before next Sunday),
    // so (b) applies: Vikram (BACKUP, looser limit) moves his weekly off and covers.
    // Week 4: the month ends 3 days after Sunday the 28th, so Rohan can move to Thursday: (a) applies.
    const employees = [employee("rohan", "Rohan Mehta"), employee("vikram", "Vikram Joshi", { maxConsecutiveWorkDays: 10 })];
    const assignments = [assign("rohan", "p-cs"), { ...assign("vikram", "p-cs"), role: "BACKUP" as const }];
    const plan = planWithOffs(employees, { rohan: 0, vikram: 0 });

    const result = run(employees, assignments, plan);
    expect(result.before.filter((i) => i.type === "NO_COVERAGE")).toHaveLength(4);
    expect(result.issues.filter((i) => i.severity === "HARD")).toEqual([]);
    expect(result.changes.map((c) => [c.employeeId, c.role, c.from, c.to])).toEqual([
      ["vikram", "BACKUP", "2025-12-07", "2025-12-03"],
      ["vikram", "BACKUP", "2025-12-14", "2025-12-10"],
      ["vikram", "BACKUP", "2025-12-21", "2025-12-17"],
      ["rohan", "PRIMARY", "2025-12-28", "2025-12-25"],
    ]);
    expect(result.changes[0].issueId).toBe("NO_COVERAGE|p-cs|2025-12-07");
  });

  it("tries PRIMARY assignees first", () => {
    // Two primaries both off on Sundays, both with room to move: the first primary (by id) moves.
    const employees = [employee("a", "Anil Kumar", { maxConsecutiveWorkDays: 10 }), employee("b", "Bhavna Joshi", { maxConsecutiveWorkDays: 10 })];
    const assignments = [assign("a", "p-cs"), assign("b", "p-cs")];
    const result = run(employees, assignments, planWithOffs(employees, { a: 0, b: 0 }));
    expect(result.issues.filter((i) => i.severity === "HARD")).toEqual([]);
    expect(result.changes.every((c) => c.role === "PRIMARY")).toBe(true);
  });

  it("leaves a gap in place when no move improves things, and does not touch the plan", () => {
    const employees = [employee("rohan", "Rohan Mehta")];
    const plan = planWithOffs(employees, { rohan: 0 });
    const before = plan.toEntries();
    const result = run(employees, [assign("rohan", "p-cs")], plan);
    expect(result.changes).toEqual([]);
    expect(result.issues.filter((i) => i.type === "NO_COVERAGE")).toHaveLength(4);
    expect(result.plan.toEntries()).toEqual(before);
  });

  it("never moves a locked weekly off", () => {
    const employees = [employee("rohan", "Rohan Mehta"), employee("vikram", "Vikram Joshi", { maxConsecutiveWorkDays: 10 })];
    const assignments = [assign("rohan", "p-cs"), { ...assign("vikram", "p-cs"), role: "BACKUP" as const }];
    const plan = planWithOffs(employees, { rohan: 0, vikram: 0 });
    const sunday = dates.indexOf("2025-12-07");
    plan.set("vikram", sunday, null); // unlock-free reset, then lock as a manual edit
    plan.set("vikram", sunday, "WEEKLY_OFF", { lock: true, manual: true });

    const result = run(employees, assignments, plan);
    expect(result.plan.status("vikram", sunday)).toBe("WEEKLY_OFF");
    expect(result.issues.some((i) => i.date === "2025-12-07" && i.type === "NO_COVERAGE")).toBe(true);
    expect(result.changes.some((c) => c.from === "2025-12-07")).toBe(false);
  });
});
