import { describe, expect, it } from "vitest";
import { leaveCellChanges, leaveImpact, type NewLeave } from "@/lib/rosters/leave-impact";
import { buildDemand } from "@/lib/scheduler/demand";
import type { Assignment, Employee, RosterEntry } from "@/lib/types";
import { validateRoster } from "@/lib/validator/validate";
import { MONTH, NO_LIMITS, SETTINGS, assign, brand, employee, offOn, process, schedule } from "../validator/fixtures";

// December 2025 (Monday the 1st). Everyone works every day except Mondays, so Sundays are worked.
const brands = [brand("chai", "Chai Tales"), brand("ut", "UrbanThread")];
const processes = [
  process("acc", "chai", "ACC", "ALL_365"),
  process("ndr", "chai", "NDR", "ALL_365"),
  process("ucs", "ut", "CS", "ALL_365"),
  process("uacc", "ut", "ACC", "ALL_EXCEPT_HOLIDAYS"),
  process("undr", "ut", "NDR", "ALL_EXCEPT_HOLIDAYS"),
];
const demand = buildDemand({ processes, coverageRules: [], holidays: [], month: MONTH });
const people: Employee[] = ["rohan", "arjun", "divya", "harsh", "meera"].map((id) =>
  employee(id, id[0].toUpperCase() + id.slice(1), NO_LIMITS),
);
const baseAssignments: Assignment[] = [
  assign("rohan", "acc", 50),
  assign("rohan", "ndr", 50),
  assign("arjun", "ucs"),
  assign("divya", "uacc"),
  assign("harsh", "undr"),
];
const baseEntries = people.flatMap((p) => schedule(p.id, offOn(1)));

function addLeave(leave: NewLeave, assignments = baseAssignments) {
  const entries = baseEntries.map((e) => ({ ...e }));
  for (const c of leaveCellChanges(leave, entries)) {
    const cell = entries.find((e) => e.employeeId === leave.employeeId && e.date === c.date)!;
    cell.status = c.to;
  }
  const validate = (rows: RosterEntry[]) =>
    validateRoster({ month: MONTH, employees: people, assignments, processes, brands, demand, entries: rows, leaves: [], settings: SETTINGS });
  return leaveImpact({
    employeeId: leave.employeeId,
    employeeName: people.find((p) => p.id === leave.employeeId)!.name,
    leave,
    entries,
    assignments,
    processes,
    brands,
    employees: people,
    demand,
    issuesBefore: validate(baseEntries),
    issuesAfter: validate(entries),
  });
}

const texts = (impact: ReturnType<typeof addLeave>) => impact.brands[0].lines.map((l) => l.text);

const leave = (employeeId: string, fromDate: string, toDate = fromDate, over: Partial<NewLeave> = {}): NewLeave => ({
  employeeId,
  fromDate,
  toDate,
  type: "SICK",
  status: "APPROVED",
  ...over,
});

describe("leaveCellChanges", () => {
  const entries: RosterEntry[] = [
    { employeeId: "rohan", date: "2025-12-13", status: "WORKING", isManual: false },
    { employeeId: "rohan", date: "2025-12-14", status: "WEEKLY_OFF", isManual: true },
    { employeeId: "rohan", date: "2025-12-15", status: "WORKING", isManual: false },
    { employeeId: "arjun", date: "2025-12-14", status: "WORKING", isManual: false },
  ];

  it("changes only the employee's leave days, and says which ones were hand-edited", () => {
    expect(leaveCellChanges(leave("rohan", "2025-12-14"), entries)).toEqual([
      { date: "2025-12-14", from: "WEEKLY_OFF", to: "LEAVE", wasManual: true },
    ]);
  });
  it("uses COMP_OFF for comp-off leave", () => {
    expect(leaveCellChanges(leave("rohan", "2025-12-13", "2025-12-15", { type: "COMP_OFF" }), entries).map((c) => c.to)).toEqual([
      "COMP_OFF",
      "COMP_OFF",
      "COMP_OFF",
    ]);
  });
  it("changes nothing for leave that is not approved", () => {
    expect(leaveCellChanges(leave("rohan", "2025-12-14", "2025-12-14", { status: "REQUESTED" }), entries)).toEqual([]);
  });
});

describe("leaveImpact", () => {
  it("sole employee of a 365-day brand on a Sunday: new HARD gaps on every process", () => {
    const impact = addLeave(leave("rohan", "2025-12-14"));
    expect(impact.headline).toBe("Leave added for Rohan. This created 2 new HARD issues across 1 brand.");
    expect(impact.newHard.map((i) => i.processId).sort()).toEqual(["acc", "ndr"]);
    expect(impact.brands).toHaveLength(1);
    expect(impact.brands[0].remaining).toEqual([]);
    expect(texts(impact)).toEqual([
      "Chai Tales: ACC now has no coverage on Sun 14 Dec.",
      "Chai Tales: NDR now has no coverage on Sun 14 Dec.",
    ]);
  });

  it("one of three employees on a brand: says what the other two still cover", () => {
    const impact = addLeave(leave("arjun", "2025-12-09"));
    expect(impact.headline).toBe("Leave added for Arjun. This created 1 new HARD issue across 1 brand.");
    expect(impact.brands[0]).toMatchObject({ brandName: "UrbanThread", remaining: ["Divya", "Harsh"] });
    expect(texts(impact)).toEqual([
      "UrbanThread: remaining 2 employees cover ACC and NDR.",
      "UrbanThread: CS now has no coverage on Tue 9 Dec.",
    ]);
    expect(impact.brands[0].lines.map((l) => l.ok)).toEqual([true, false]);
  });

  it("when someone else shares the process, the remaining employees cover everything", () => {
    const impact = addLeave(leave("arjun", "2025-12-09"), [...baseAssignments, assign("meera", "ucs")]);
    expect(impact.headline).toBe("Leave added for Arjun. This created no new HARD issues.");
    expect(texts(impact)).toEqual(["UrbanThread: remaining 3 employees cover ACC, CS and NDR."]);
  });

  it("counts only the people on the processes a line names", () => {
    // With Meera sharing CS, all three processes stay covered by three people. Without her,
    // Divya's leave leaves CS and NDR covered by Arjun and Harsh: 2 people, the count for that line.
    const impact = addLeave(leave("arjun", "2025-12-09"), [...baseAssignments, assign("meera", "ucs")]);
    expect(texts(impact)[0]).toBe("UrbanThread: remaining 3 employees cover ACC, CS and NDR.");
    const solo = addLeave(leave("divya", "2025-12-09"));
    expect(texts(solo)).toEqual(["UrbanThread: remaining 2 employees cover CS and NDR.", "UrbanThread: ACC now has no coverage on Tue 9 Dec."]);
  });

  it("groups several days into one line per process", () => {
    const impact = addLeave(leave("arjun", "2025-12-09", "2025-12-11"));
    expect(texts(impact)).toContain("UrbanThread: CS now has no coverage on Tue 9 Dec, Wed 10 Dec and Thu 11 Dec.");
  });

  it("requested (not approved) leave is saved without touching the roster", () => {
    const impact = addLeave(leave("rohan", "2025-12-14", "2025-12-14", { status: "REQUESTED" }));
    expect(impact).toEqual({
      headline: "Leave saved for Rohan as requested (not yet approved). The roster only changes for approved leave.",
      newHard: [],
      brands: [],
    });
  });
});
