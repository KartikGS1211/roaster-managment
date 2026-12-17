import { describe, expect, it } from "vitest";
import { csvField, issuesCsv, rosterGridCsv } from "@/lib/rosters/csv";
import { buildRosterGrid } from "@/lib/rosters/grid";
import type { Issue } from "@/lib/types";

describe("csvField", () => {
  it("leaves plain text alone and quotes commas, quotes, line breaks and edge spaces", () => {
    expect(csvField("Rohan Mehta")).toBe("Rohan Mehta");
    expect(csvField("Mehta, Rohan")).toBe('"Mehta, Rohan"');
    expect(csvField('Say "hi"')).toBe('"Say ""hi"""');
    expect(csvField("two\nlines")).toBe('"two\nlines"');
    expect(csvField(" padded")).toBe('" padded"');
    expect(csvField(null)).toBe("");
    expect(csvField(3)).toBe("3");
  });

  it("stops spreadsheet formulas from running", () => {
    expect(csvField("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvField("+1")).toBe("'+1");
    expect(csvField("@sum")).toBe("'@sum");
    expect(csvField("-x,y")).toBe(`"'-x,y"`);
  });
});

describe("rosterGridCsv", () => {
  it("writes one row per employee and one column per date, with status codes", () => {
    const grid = buildRosterGrid({
      month: "2027-02",
      entries: [
        { employeeId: "e1", date: "2027-02-01", status: "WORKING", isManual: false },
        { employeeId: "e1", date: "2027-02-02", status: "WEEKLY_OFF", isManual: true },
        { employeeId: "e2", date: "2027-02-01", status: "LEAVE", isManual: false },
        { employeeId: "e2", date: "2027-02-02", status: "COMP_OFF", isManual: false },
        { employeeId: "e3", date: "2027-02-01", status: "HOLIDAY", isManual: false },
      ],
      issues: [],
      employees: [
        { id: "e1", name: "Zara", podId: "p1" },
        { id: "e2", name: "Amit, Jr", podId: "p1" },
        { id: "e3", name: "Bela", podId: "p2" },
      ],
      pods: [
        { id: "p1", name: "Pod A", leadEmployeeId: null },
        { id: "p2", name: "Pod B", leadEmployeeId: null },
      ],
      assignments: [],
      holidays: [],
    });
    const lines = rosterGridCsv(grid).split("\r\n");
    expect(lines[0].split(",").slice(0, 4)).toEqual(["Pod", "Employee", "2027-02-01", "2027-02-02"]);
    expect(lines[0].split(",")).toHaveLength(2 + 28); // February 2027 has 28 days
    const row = (name: string) => lines.find((l) => l.includes(name))!.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
    expect(row("Zara").slice(0, 4)).toEqual(["Pod A", "Zara", "W", "WO"]);
    expect(row("Amit").slice(0, 4)).toEqual(["Pod A", '"Amit, Jr"', "L", "CO"]);
    expect(row("Bela").slice(0, 4)).toEqual(["Pod B", "Bela", "H", ""]); // no entry: empty cell
    expect(lines.at(-1)).toBe(""); // ends with a line break
  });
});

describe("issuesCsv", () => {
  const names = {
    employees: { e1: "Rohan Mehta", e2: "Ananya Iyer" },
    brands: { b1: "Chai Tales" },
    processes: { p1: "ACC" },
  };
  const issue = (over: Partial<Issue>): Issue => ({
    id: "x",
    severity: "HARD",
    type: "NO_COVERAGE",
    employeeIds: [],
    message: "msg",
    suggestions: [],
    ...over,
  });

  it("writes HARD issues first, then by date, with names, labels and suggestions", () => {
    const csv = issuesCsv(
      [
        issue({ id: "s", severity: "SOFT", type: "PREFERENCE_VIOLATED", date: "2027-01-01", employeeIds: ["e1"], message: "soft one" }),
        issue({ id: "h2", date: "2027-01-07", brandId: "b1", processId: "p1", message: "Chai Tales (ACC) has no coverage, Thu" }),
        issue({
          id: "h1",
          date: "2027-01-03",
          brandId: "b1",
          processId: "p1",
          employeeIds: ["e1"],
          message: "gap",
          suggestions: [
            { action: "ASSIGN_BACKUP", employeeId: "e2", message: "ignored" },
            { action: "MOVE_WEEKLY_OFF", message: "Move a weekly off" },
          ],
        }),
      ],
      names,
    );
    const lines = csv.trimEnd().split("\r\n");
    expect(lines[0]).toBe("Severity,Type,Date,Day,Brand,Process,Employees,Message,Suggestions");
    expect(lines[1]).toBe("HARD,No coverage,2027-01-03,Sun 3 Jan,Chai Tales,ACC,Rohan Mehta,gap,Assign Ananya Iyer as backup | Move a weekly off");
    expect(lines[2]).toBe('HARD,No coverage,2027-01-07,Thu 7 Jan,Chai Tales,ACC,,"Chai Tales (ACC) has no coverage, Thu",');
    expect(lines[3]).toBe("SOFT,Preference not met,2027-01-01,Fri 1 Jan,,,Rohan Mehta,soft one,");
  });

  it("writes just the header when there are no issues", () => {
    expect(issuesCsv([], names)).toBe("Severity,Type,Date,Day,Brand,Process,Employees,Message,Suggestions\r\n");
  });
});
