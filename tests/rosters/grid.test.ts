import { describe, expect, it } from "vitest";
import { buildRosterGrid, cellKey, type GridInput } from "@/lib/rosters/grid";
import type { Issue } from "@/lib/types";

const issue = (date: string | undefined, severity: Issue["severity"]): Issue => ({
  id: `${date}-${severity}-${Math.random()}`,
  severity,
  type: severity === "HARD" ? "NO_COVERAGE" : "PREFERENCE_VIOLATED",
  date,
  employeeIds: [],
  message: "",
  suggestions: [],
});

const base: GridInput = {
  month: "2027-02",
  entries: [
    { employeeId: "e1", date: "2027-02-01", status: "WORKING", isManual: false },
    { employeeId: "e1", date: "2027-02-07", status: "WEEKLY_OFF", isManual: true },
    { employeeId: "e2", date: "2027-02-01", status: "LEAVE", isManual: false },
    { employeeId: "e3", date: "2027-02-01", status: "HOLIDAY", isManual: false },
  ],
  issues: [issue("2027-02-01", "HARD"), issue("2027-02-01", "SOFT"), issue("2027-02-03", "SOFT"), issue(undefined, "HARD")],
  employees: [
    { id: "e1", name: "Zara", podId: "p1" },
    { id: "e2", name: "Amit", podId: "p1" },
    { id: "e3", name: "Bela", podId: "p2" },
    { id: "e4", name: "Not Rostered", podId: "p3" },
  ],
  pods: [
    { id: "p2", name: "Beta Pod", leadEmployeeId: null },
    { id: "p1", name: "Alpha Pod", leadEmployeeId: "e1" },
    { id: "p3", name: "Empty Pod", leadEmployeeId: null },
  ],
  assignments: [
    { employeeId: "e1", brandName: "Mitti Pots", processName: "CS" },
    { employeeId: "e1", brandName: "Chai Tales", processName: "NDR" },
    { employeeId: "e1", brandName: "Chai Tales", processName: "ACC" },
  ],
  holidays: [{ date: "2027-02-03", name: "Founders Day" }],
};

describe("buildRosterGrid", () => {
  const grid = buildRosterGrid(base);

  it("has one column per day with weekday letters, Sundays and holidays", () => {
    expect(grid.dates).toHaveLength(28);
    expect(grid.dates[0]).toMatchObject({ date: "2027-02-01", day: 1, weekdayLetter: "M", isSunday: false, holiday: null });
    expect(grid.dates[6]).toMatchObject({ date: "2027-02-07", weekdayLetter: "S", isSunday: true });
    expect(grid.dates[2].holiday).toBe("Founders Day");
  });

  it("counts issues per date and marks dates with HARD issues; undated issues are not placed", () => {
    expect(grid.dates[0]).toMatchObject({ issueCount: 2, hardCount: 1 });
    expect(grid.dates[2]).toMatchObject({ issueCount: 1, hardCount: 0 });
    expect(grid.dates[1]).toMatchObject({ issueCount: 0, hardCount: 0 });
    expect(grid.dates.reduce((s, d) => s + d.issueCount, 0)).toBe(3);
  });

  it("looks up cells by employee and date, including the manual flag", () => {
    expect(grid.cells[cellKey("e1", "2027-02-07")]).toEqual({ status: "WEEKLY_OFF", isManual: true });
    expect(grid.cells[cellKey("e2", "2027-02-01")]).toEqual({ status: "LEAVE", isManual: false });
    expect(grid.cells[cellKey("e2", "2027-02-02")]).toBeUndefined();
  });

  it("groups rostered employees by pod (pods by name, lead first) and skips empty pods", () => {
    expect(grid.pods.map((p) => [p.name, p.employees.map((e) => e.name)])).toEqual([
      ["Alpha Pod", ["Zara", "Amit"]],
      ["Beta Pod", ["Bela"]],
    ]);
    expect(grid.pods[0].employees[0].isLead).toBe(true);
    expect(grid.pods[0].employees[1].isLead).toBe(false);
  });

  it("summarises assigned brands per employee", () => {
    expect(grid.pods[0].employees[0].brands).toBe("Chai Tales (ACC, NDR), Mitti Pots (CS)");
    expect(grid.pods[0].employees[1].brands).toBe("No assignments");
  });
});
