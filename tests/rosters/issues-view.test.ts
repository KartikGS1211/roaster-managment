import { describe, expect, it } from "vitest";
import { getDatesInMonth } from "@/lib/dates";
import { cellKey } from "@/lib/rosters/grid";
import { filterIssues, ISSUE_EXPLANATIONS, issueTarget, newHardIssues, summaryLine } from "@/lib/rosters/issues-view";
import { ISSUE_TYPES, type EntryStatus, type Issue } from "@/lib/types";

const issue = (over: Partial<Issue>): Issue => ({
  id: Math.random().toString(),
  severity: "HARD",
  type: "NO_COVERAGE",
  employeeIds: [],
  message: "",
  suggestions: [],
  ...over,
});

const MONTH = "2027-01";
const dates = getDatesInMonth(MONTH);
// Rohan works every day except Sun 3 and Sun 17; Vikram is not on the roster.
const status = (employeeId: string, date: string): EntryStatus | null =>
  employeeId !== "rohan" ? null : date === "2027-01-03" || date === "2027-01-17" ? "WEEKLY_OFF" : "WORKING";
const lookup = { month: MONTH, dates, status };

describe("ISSUE_EXPLANATIONS", () => {
  it("explains every issue type", () => {
    for (const t of ISSUE_TYPES) expect(ISSUE_EXPLANATIONS[t].length).toBeGreaterThan(20);
    expect(ISSUE_EXPLANATIONS.NO_COVERAGE).toBe("Nobody assigned to this process is working on a day it must be covered.");
  });
});

describe("summaryLine", () => {
  it("says how many HARD issues block publishing", () => {
    expect(summaryLine(3, 5)).toBe("3 HARD issues need attention before publishing.");
    expect(summaryLine(1, 0)).toBe("1 HARD issue needs attention before publishing.");
    expect(summaryLine(0, 2)).toBe("No HARD issues: this roster can be published. 2 SOFT issues to review.");
    expect(summaryLine(0, 0)).toBe("No issues. This roster is ready to publish.");
  });
});

describe("filterIssues", () => {
  const issues = [
    issue({ id: "a", brandId: "chai", processId: "cs", date: "2027-01-05", employeeIds: ["rohan"] }),
    issue({ id: "b", brandId: "chai", processId: "acc", date: "2027-01-20", employeeIds: ["rohan"], type: "UNDER_STAFFED" }),
    issue({ id: "c", brandId: "glow", processId: "gcs", date: "2027-01-10", employeeIds: ["pooja"], severity: "SOFT", type: "PREFERENCE_VIOLATED" }),
    issue({ id: "d", type: "NO_WEEKLY_OFF", employeeIds: ["pooja"] }), // undated
  ];
  const ids = (f: Parameters<typeof filterIssues>[1]) => filterIssues(issues, f).map((i) => i.id);

  it("returns everything without filters", () => expect(ids({})).toEqual(["a", "b", "c", "d"]));
  it("filters by brand, process, employee and type", () => {
    expect(ids({ brandId: "chai" })).toEqual(["a", "b"]);
    expect(ids({ processId: "acc" })).toEqual(["b"]);
    expect(ids({ employeeId: "pooja" })).toEqual(["c", "d"]);
    expect(ids({ type: "PREFERENCE_VIOLATED" })).toEqual(["c"]);
  });
  it("filters by an inclusive date range and drops undated issues when a range is set", () => {
    expect(ids({ from: "2027-01-05", to: "2027-01-10" })).toEqual(["a", "c"]);
    expect(ids({ from: "2027-01-11" })).toEqual(["b"]);
  });
  it("combines filters", () => expect(ids({ brandId: "chai", to: "2027-01-10" })).toEqual(["a"]));
});

describe("issueTarget", () => {
  it("points a coverage issue at the affected people on that date", () => {
    expect(issueTarget(issue({ date: "2027-01-05", employeeIds: ["rohan"] }), lookup)).toEqual({
      cells: [cellKey("rohan", "2027-01-05")],
      dates: [],
    });
  });

  it("marks the date column when nobody involved is on the roster", () => {
    expect(issueTarget(issue({ date: "2027-01-05", employeeIds: [] }), lookup)).toEqual({ cells: [], dates: ["2027-01-05"] });
    expect(issueTarget(issue({ date: "2027-01-05", employeeIds: ["vikram"] }), lookup)).toEqual({ cells: [], dates: ["2027-01-05"] });
  });

  it("covers the whole working run for too many days in a row", () => {
    // Run from Mon 4 to Sat 16 (13 days); the issue is dated on the first day over a limit of 6.
    const t = issueTarget(issue({ type: "MAX_CONSECUTIVE_DAYS", date: "2027-01-10", employeeIds: ["rohan"] }), lookup);
    expect(t.cells).toHaveLength(13);
    expect(t.cells[0]).toBe(cellKey("rohan", "2027-01-04"));
    expect(t.cells.at(-1)).toBe(cellKey("rohan", "2027-01-16"));
  });

  it("covers the whole Monday–Sunday week for a missing weekly off", () => {
    const t = issueTarget(issue({ type: "NO_WEEKLY_OFF", date: "2027-01-04", employeeIds: ["rohan"] }), lookup);
    expect(t.cells.map((k) => k.split("|")[1])).toEqual(["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"]);
  });

  it("returns nothing for an undated issue", () => {
    expect(issueTarget(issue({ employeeIds: ["rohan"] }), lookup)).toEqual({ cells: [], dates: [] });
  });
});

describe("newHardIssues", () => {
  const gap = issue({ id: "NO_COVERAGE|acc|2027-01-03" });
  const soft = issue({ id: "PREFERENCE_VIOLATED|rohan|2027-01-03", severity: "SOFT" });

  it("returns HARD issues that were not there before", () => {
    expect(newHardIssues([], [gap, soft])).toEqual([gap]);
  });
  it("ignores HARD issues that already existed, and SOFT ones", () => {
    expect(newHardIssues([gap], [gap, soft])).toEqual([]);
  });
  it("treats an issue that turned from SOFT into HARD as new", () => {
    const hardNow = issue({ id: "X|a|2027-01-05" });
    expect(newHardIssues([{ ...hardNow, severity: "SOFT" }], [hardNow])).toEqual([hardNow]);
  });
  it("returns nothing when an edit fixes issues", () => {
    expect(newHardIssues([gap], [])).toEqual([]);
  });
});
