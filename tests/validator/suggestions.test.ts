import { describe, expect, it } from "vitest";
import { buildDemand } from "@/lib/scheduler/demand";
import type { Assignment, Employee, Issue, Leave, RosterEntry } from "@/lib/types";
import { NO_BACKUP_MESSAGE, suggestBackups, withBackupSuggestions } from "@/lib/validator/suggestions";
import { validateRoster } from "@/lib/validator/validate";
import {
  MONTH,
  NO_LIMITS,
  SETTINGS,
  approvedLeave,
  assign,
  brand,
  employee,
  except,
  offOn,
  process,
  schedule,
  workAll,
} from "./fixtures";

// December 2025. Chai Tales ACC and CS run 365 days; Rohan (pod1) is the only PRIMARY on both and is
// off every Sunday, so Sun 14 Dec is a NO_COVERAGE gap. Voltix runs a 365 process and a Sunday-closed one.
const SUN = "2025-12-14";
const brands = [brand("chai", "Chai Tales"), brand("voltix", "Voltix")];
const processes = [
  process("acc", "chai", "ACC", "ALL_365"),
  process("cs", "chai", "CS", "ALL_365"),
  process("vcs", "voltix", "CS", "OFF_SUN_AND_HOLIDAYS"),
  process("v365", "voltix", "NDR", "ALL_365"),
];
const pods = [
  { id: "pod1", name: "Pod Phoenix" },
  { id: "pod2", name: "Pod Orion" },
];
const demand = buildDemand({ processes, coverageRules: [], holidays: [], month: MONTH });
const loose = (podId = "pod2"): Partial<Employee> => ({ ...NO_LIMITS, podId });
const backupOf = (employeeId: string, processId: string): Assignment => ({ ...assign(employeeId, processId), role: "BACKUP" });

const rohan = employee("rohan", "Rohan", loose("pod1"));
const rohanRows = { employees: [rohan], assignments: [assign("rohan", "acc", 50), assign("rohan", "cs", 50)], entries: schedule("rohan", offOn(0)) };

function scenario(extra: { employees: Employee[]; assignments?: Assignment[]; entries: RosterEntry[]; leaves?: Leave[] }) {
  return {
    employees: [...rohanRows.employees, ...extra.employees],
    assignments: [...rohanRows.assignments, ...(extra.assignments ?? [])],
    entries: [...rohanRows.entries, ...extra.entries],
    leaves: extra.leaves ?? [],
  };
}

function gapOn(s: ReturnType<typeof scenario>, processId = "acc"): Issue {
  const issues = validateRoster({ month: MONTH, ...s, processes, brands, demand, settings: SETTINGS });
  const gap = issues.find((i) => i.processId === processId && i.date === SUN);
  if (!gap) throw new Error("expected a coverage gap on Sun 14 Dec");
  return gap;
}

const suggest = (s: ReturnType<typeof scenario>, issue = gapOn(s)) =>
  suggestBackups({ issue, ...s, processes, brands, pods, demand, settings: SETTINGS });

describe("suggestBackups: ranking", () => {
  // Everyone below is free on Sun 14 Dec. Each pair differs in exactly one ranking criterion.
  const s = scenario({
    employees: [
      employee("asha", "Asha", loose("pod1")), // same pod as Rohan, nothing else
      employee("bala", "Bala", loose()), // BACKUP on ACC (and so on the brand)
      employee("chitra", "Chitra", loose()), // PRIMARY on another Chai Tales process
      employee("dev", "Dev", loose()), // other brand, on leave 1–5 Dec: fewest days worked
      employee("gita", "Gita", loose()), // other brand, also off Mon 15: shorter run than Farid
      employee("farid", "Farid", loose()),
    ],
    assignments: [backupOf("bala", "acc"), assign("chitra", "cs"), assign("dev", "vcs"), assign("gita", "vcs"), assign("farid", "vcs")],
    entries: [
      ...schedule("asha", offOn(0)),
      ...schedule("bala", offOn(0)),
      ...schedule("chitra", except(workAll, { [SUN]: "WEEKLY_OFF", "2025-12-07": "WEEKLY_OFF" })),
      ...schedule("dev", except(offOn(0), { "2025-12-01": "LEAVE", "2025-12-02": "LEAVE", "2025-12-03": "LEAVE" })),
      ...schedule("gita", except(offOn(0), { "2025-12-15": "WEEKLY_OFF" })),
      ...schedule("farid", offOn(0)),
    ],
    leaves: [approvedLeave("dev", "2025-12-01", "2025-12-03")],
  });

  it("orders by same pod, backup role, same brand, fewest days worked, then shortest run", () => {
    const { candidates, message } = suggest(s);
    expect(message).toBeNull();
    expect(candidates.map((c) => c.name)).toEqual(["Asha", "Bala", "Chitra", "Dev", "Gita", "Farid"]);
    // Scores follow the order strictly.
    for (let i = 1; i < candidates.length; i++) expect(candidates[i - 1].score).toBeGreaterThan(candidates[i].score);
  });

  it("explains each candidate in plain English", () => {
    const byName = Object.fromEntries(suggest(s).candidates.map((c) => [c.name, c.reasons]));
    expect(byName.Asha).toEqual([
      "Same pod (Pod Phoenix).",
      "Free on Sun 14 Dec (weekly off).",
      "Has worked 12 days this month so far.", // 1–13 Dec minus Sunday the 7th
      "Would be 13 days in a row (limit 31).",
      "Earns a comp-off day for working a Sunday.",
    ]);
    expect(byName.Bala[0]).toBe("Backup for Chai Tales (ACC).");
    expect(byName.Chitra[0]).toBe("Already works on Chai Tales.");
    expect(byName.Dev).toContain("Has worked 9 days this month so far."); // 3 days of leave
    expect(byName.Gita).toContain("Would be 7 days in a row (limit 31).");
  });

  it("never offers a PRIMARY of the process (putting them back to work is moving their weekly off)", () => {
    expect(suggest(s).candidates.map((c) => c.employeeId)).not.toContain("rohan");
  });

  it("warns when taking a weekly off leaves the week short", () => {
    const strict = scenario({ employees: [employee("asha", "Asha", { podId: "pod1", maxConsecutiveWorkDays: 31 })], entries: schedule("asha", offOn(0)) });
    expect(suggest(strict).candidates[0].reasons).toContain(
      "Warning: this leaves them with 0 weekly offs in the week Mon 8 Dec – Sun 14 Dec (needs 1).",
    );
  });
});

describe("suggestBackups: who is excluded", () => {
  const s = scenario({
    employees: [
      employee("asha", "Asha", loose()), // qualifies: the control
      employee("lina", "Lina", loose()), // on approved leave that day
      employee("hari", "Hari", { ...loose(), active: false }), // inactive
      employee("kiran", "Kiran", loose()), // the only one working Voltix NDR that day
      employee("tara", "Tara", { podId: "pod2", weeklyOffsPerWeek: 0, maxConsecutiveWorkDays: 6 }), // would work 13 days in a row
      employee("om", "Om", loose()), // on a comp-off day
      employee("nila", "Nila", loose()), // working with slack: Voltix NDR is still covered by Kiran
    ],
    assignments: [assign("kiran", "v365"), assign("nila", "v365")],
    entries: [
      ...schedule("asha", offOn(0)),
      ...schedule("lina", except(offOn(0), { [SUN]: "LEAVE" })),
      ...schedule("hari", offOn(0)),
      ...schedule("kiran", workAll),
      ...schedule("tara", offOn(0)),
      ...schedule("om", except(offOn(6), { [SUN]: "COMP_OFF" })),
      ...schedule("nila", workAll),
    ],
    leaves: [approvedLeave("lina", SUN)],
  });

  it("leaves out anyone on leave, inactive, needed elsewhere, over the consecutive-day limit, or on comp-off", () => {
    const ids = suggest(s).candidates.map((c) => c.employeeId);
    expect(ids).toContain("asha");
    for (const excluded of ["lina", "hari", "tara", "om"]) expect(ids).not.toContain(excluded);
  });

  it("offers someone already working only when their own processes keep their minimum without them", () => {
    // Kiran and Nila both work Voltix NDR (needs 1): either can go, but not both, so each is offered.
    const ids = suggest(s).candidates.map((c) => c.employeeId);
    expect(ids).toEqual(expect.arrayContaining(["kiran", "nila"]));
    const alone = scenario({ employees: [employee("kiran", "Kiran", loose())], assignments: [assign("kiran", "v365")], entries: schedule("kiran", workAll) });
    expect(suggest(alone).candidates).toEqual([]);
  });
});

describe("suggestBackups: nobody qualifies", () => {
  it("returns an empty list and the advice message", () => {
    const only = scenario({ employees: [], entries: [] });
    expect(suggest(only)).toEqual({ candidates: [], message: NO_BACKUP_MESSAGE });
    expect(NO_BACKUP_MESSAGE).toBe("No backup available. Consider moving the leave date or changing another weekly off.");
  });

  it("returns nothing (and no message) for issues that are not coverage gaps", () => {
    const issue: Issue = { id: "x", severity: "HARD", type: "MAX_CONSECUTIVE_DAYS", employeeIds: ["rohan"], date: SUN, message: "", suggestions: [] };
    expect(suggest(scenario({ employees: [], entries: [] }), issue)).toEqual({ candidates: [], message: null });
  });
});

describe("withBackupSuggestions", () => {
  it("adds the top 3 as ASSIGN_BACKUP suggestions, or the advice when nobody qualifies", () => {
    const s = scenario({
      employees: ["a", "b", "c", "d"].map((id) => employee(id, id.toUpperCase(), loose())),
      entries: ["a", "b", "c", "d"].flatMap((id) => schedule(id, offOn(0))),
    });
    const issues = validateRoster({ month: MONTH, ...s, processes, brands, demand, settings: SETTINGS });
    const out = withBackupSuggestions(issues, { ...s, processes, brands, pods, demand, settings: SETTINGS });
    const gap = out.find((i) => i.processId === "acc" && i.date === SUN)!;
    expect(gap.suggestions).toHaveLength(3);
    expect(gap.suggestions[0]).toMatchObject({ action: "ASSIGN_BACKUP", employeeId: "a", processId: "acc", date: SUN });

    const none = withBackupSuggestions(issues, { ...rohanRows, leaves: [], processes, brands, demand, settings: SETTINGS });
    expect(none.find((i) => i.id === gap.id)!.suggestions).toEqual([
      { action: "MOVE_WEEKLY_OFF", message: NO_BACKUP_MESSAGE, processId: "acc", date: SUN },
    ]);
  });
});

describe("validateRoster with temporary covers", () => {
  it("counts a cover toward its process on its own date only", () => {
    const s = scenario({ employees: [employee("asha", "Asha", loose())], entries: schedule("asha", workAll) });
    const run = (dates: string[]) =>
      validateRoster({
        month: MONTH,
        ...s,
        processes,
        brands,
        demand,
        settings: SETTINGS,
        temporaryCovers: dates.map((date) => ({ employeeId: "asha", processId: "acc", date })),
      }).filter((i) => i.processId === "acc");
    const gaps = run([]).map((i) => i.date);
    expect(gaps).toContain(SUN);
    const covered = run([SUN]).map((i) => i.date);
    expect(covered).not.toContain(SUN);
    expect(covered).toEqual(gaps.filter((d) => d !== SUN)); // other Sundays are still gaps
  });
});
