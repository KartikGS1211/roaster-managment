import { describe, expect, it } from "vitest";
import type { Issue, RosterEntry } from "@/lib/types";
import { summarizeRoster } from "@/lib/validator/summary";

const entry = (employeeId: string, date: string, status: RosterEntry["status"]): RosterEntry => ({
  employeeId,
  date,
  status,
  isManual: false,
});
const issue = (severity: Issue["severity"], type: Issue["type"]): Issue => ({
  id: `${type}-${Math.random()}`,
  severity,
  type,
  employeeIds: [],
  message: "",
  suggestions: [],
});

describe("summarizeRoster", () => {
  it("counts employees, entries by status, and issues by severity and type", () => {
    const entries = [
      entry("a", "2027-01-01", "WORKING"),
      entry("a", "2027-01-02", "WEEKLY_OFF"),
      entry("b", "2027-01-01", "WORKING"),
      entry("b", "2027-01-02", "LEAVE"),
    ];
    const issues = [issue("HARD", "NO_COVERAGE"), issue("HARD", "NO_COVERAGE"), issue("SOFT", "PREFERENCE_VIOLATED")];

    expect(summarizeRoster(entries, issues)).toEqual({
      employees: 2,
      entries: 4,
      entriesByStatus: { WORKING: 2, WEEKLY_OFF: 1, LEAVE: 1 },
      issues: { total: 3, hard: 2, soft: 1, byType: { NO_COVERAGE: 2, PREFERENCE_VIOLATED: 1 } },
    });
  });

  it("handles an empty roster", () => {
    expect(summarizeRoster([], [])).toEqual({
      employees: 0,
      entries: 0,
      entriesByStatus: {},
      issues: { total: 0, hard: 0, soft: 0, byType: {} },
    });
  });
});
