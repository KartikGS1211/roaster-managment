import { describe, expect, it } from "vitest";
import { checkPublish } from "@/lib/rosters/publish-rules";
import type { Issue } from "@/lib/types";

const issue = (severity: Issue["severity"], n: number): Issue => ({
  id: `${severity}-${n}`,
  severity,
  type: severity === "HARD" ? "NO_COVERAGE" : "PREFERENCE_VIOLATED",
  employeeIds: [],
  message: "",
  suggestions: [],
});

describe("checkPublish", () => {
  it("allows publishing with no HARD issues, with or without a note", () => {
    expect(checkPublish([issue("SOFT", 1)], undefined)).toEqual({ ok: true, note: null, hardIssues: 0 });
    expect(checkPublish([], "  Approved by ops  ")).toEqual({ ok: true, note: "Approved by ops", hardIssues: 0 });
  });

  it("blocks publishing with HARD issues when there is no note", () => {
    for (const note of [undefined, null, "", "   "]) {
      const d = checkPublish([issue("HARD", 1), issue("HARD", 2), issue("SOFT", 3)], note);
      expect(d).toMatchObject({ ok: false, code: "NOTE_REQUIRED", hardIssues: 2 });
      if (!d.ok) expect(d.message).toContain("2 HARD issue(s)");
    }
  });

  it("allows publishing with known HARD issues when a note explains why", () => {
    expect(checkPublish([issue("HARD", 1)], " Client agreed to Sunday gaps ")).toEqual({
      ok: true,
      note: "Client agreed to Sunday gaps",
      hardIssues: 1,
    });
  });
});
