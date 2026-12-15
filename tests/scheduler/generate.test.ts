import { describe, expect, it } from "vitest";
import { getWeekday } from "@/lib/dates";
import { approvedLeave, assign, brand, employee, process } from "../validator/fixtures";
import { datesWith, fullWeeks, gen, holiday } from "./generate-helpers";

// December 2025 starts on Monday: full weeks 1–7, 8–14, 15–21, 22–28; 29–31 is a partial week.
const chai = brand("b-chai", "Chai Tales");
const cs365 = process("p-cs", "b-chai", "CS", "ALL_365");

const hard = (issues: { severity: string }[]) => issues.filter((i) => i.severity === "HARD");

describe("two employees on one process", () => {
  const scenario = {
    employees: [employee("a", "Anil Kumar"), employee("b", "Bhavna Joshi")],
    brands: [chai],
    processes: [cs365],
    assignments: [assign("a", "p-cs"), assign("b", "p-cs")],
  };

  it("staggers weekly offs so there are no gaps", () => {
    const { entries, issues } = gen(scenario);
    const offA = datesWith(entries, "a", "WEEKLY_OFF");
    const offB = datesWith(entries, "b", "WEEKLY_OFF");
    expect(offA.filter((d) => offB.includes(d))).toEqual([]); // never off on the same day
    expect(hard(issues)).toEqual([]);
  });

  it("gives each employee exactly one weekly off in every full week", () => {
    const { entries } = gen(scenario);
    for (const id of ["a", "b"]) {
      const offs = datesWith(entries, id, "WEEKLY_OFF");
      for (const week of fullWeeks("2025-12")) {
        expect(week.filter((d) => offs.includes(d))).toHaveLength(1);
      }
    }
  });
});

describe("sole employee on an ALL_365 process", () => {
  const scenario = {
    employees: [employee("rohan", "Rohan Mehta")],
    brands: [chai],
    processes: [cs365],
    assignments: [assign("rohan", "p-cs")],
  };

  it("still takes a weekly off every week, and each one is reported as a HARD NO_COVERAGE issue", () => {
    const { entries, issues } = gen(scenario);
    const offs = datesWith(entries, "rohan", "WEEKLY_OFF");
    for (const week of fullWeeks("2025-12")) {
      expect(week.some((d) => offs.includes(d))).toBe(true); // not skipped
    }
    const gaps = issues.filter((i) => i.type === "NO_COVERAGE");
    expect(gaps.every((i) => i.severity === "HARD")).toBe(true);
    expect(gaps.map((i) => i.date)).toEqual(offs);
    expect(gaps[0].message).toMatch(/^Chai Tales \(CS\) has no coverage on /);
  });

  it("the only issues are those coverage gaps: working stretches stay within the limit", () => {
    const { issues } = gen(scenario);
    expect(issues.every((i) => i.type === "NO_COVERAGE")).toBe(true);
  });

  it("keeps stretches within the limit in a month that starts mid-week (December 2026 starts on Tuesday)", () => {
    const { issues } = gen({ ...scenario, month: "2026-12" });
    expect(issues.filter((i) => i.type === "MAX_CONSECUTIVE_DAYS" || i.type === "NO_WEEKLY_OFF")).toEqual([]);
  });
});

describe("sole employee plus a BACKUP", () => {
  const scenario = {
    employees: [employee("rohan", "Rohan Mehta"), employee("vikram", "Vikram Joshi")],
    brands: [chai],
    processes: [cs365],
    assignments: [assign("rohan", "p-cs"), { ...assign("vikram", "p-cs"), role: "BACKUP" as const }],
  };

  it("the backup works on the primary's weekly offs, so there are no coverage gaps", () => {
    const { entries, issues } = gen(scenario);
    expect(hard(issues)).toEqual([]);
    for (const day of datesWith(entries, "rohan", "WEEKLY_OFF")) {
      expect(datesWith(entries, "vikram", "WORKING")).toContain(day);
    }
  });

  it("the backup still gets their own weekly offs", () => {
    const { entries } = gen(scenario);
    const offs = datesWith(entries, "vikram", "WEEKLY_OFF");
    for (const week of fullWeeks("2025-12")) expect(week.some((d) => offs.includes(d))).toBe(true);
  });
});

describe("process closed on Sundays", () => {
  const desi = brand("b-desi", "Desi Crunch");
  const csWeekdays = process("p-desi", "b-desi", "CS", "OFF_SUN_AND_HOLIDAYS");
  const scenario = { brands: [desi], processes: [csWeekdays], assignments: [assign("priya", "p-desi")] };

  it("Sunday (closed) is chosen as the free weekly off", () => {
    const { entries, issues } = gen({ ...scenario, employees: [employee("priya", "Priya Nair")] });
    expect(datesWith(entries, "priya", "WEEKLY_OFF")).toEqual(["2025-12-07", "2025-12-14", "2025-12-21", "2025-12-28"]);
    expect(issues).toEqual([]);
  });

  it("a free day beats a preferred weekday (preferences only break ties)", () => {
    const { entries } = gen({ ...scenario, employees: [employee("priya", "Priya Nair", { preferredOffDays: [3] })] });
    const offs = datesWith(entries, "priya", "WEEKLY_OFF");
    expect(offs.every((d) => getWeekday(d) === 0)).toBe(true);
  });

  it("holidays become HOLIDAY, and a closed Sunday in a partial week is still a day off (January 2027)", () => {
    const { entries, issues } = gen({
      ...scenario,
      month: "2027-01", // Friday the 1st: Fri 1 – Sun 3 is a partial week
      employees: [employee("priya", "Priya Nair")],
      holidays: [holiday("2027-01-01"), holiday("2027-01-14"), holiday("2027-01-26")],
    });
    expect(datesWith(entries, "priya", "HOLIDAY")).toEqual(["2027-01-01", "2027-01-14", "2027-01-26"]);
    expect(datesWith(entries, "priya", "WEEKLY_OFF")).toEqual([
      "2027-01-03",
      "2027-01-10",
      "2027-01-17",
      "2027-01-24",
      "2027-01-31",
    ]);
    expect(issues).toEqual([]);
  });
});

describe("holidays and comp-off credits", () => {
  it("an ALL_365 employee works the holiday and earns a HOLIDAY comp-off credit", () => {
    const { entries, compOffCredits } = gen({
      employees: [employee("a", "Anil Kumar"), employee("b", "Bhavna Joshi")],
      brands: [chai],
      processes: [cs365],
      assignments: [assign("a", "p-cs"), assign("b", "p-cs")],
      holidays: [holiday("2025-12-25", "Christmas")],
    });
    expect(datesWith(entries, "a", "HOLIDAY")).toEqual([]);
    const christmas = compOffCredits.filter((c) => c.date === "2025-12-25");
    expect(christmas.length).toBeGreaterThan(0);
    expect(christmas.every((c) => c.reason === "HOLIDAY" && c.processIds.includes("p-cs"))).toBe(true);
    // Sundays worked on an open process earn credits too.
    expect(compOffCredits.some((c) => c.reason === "SUNDAY")).toBe(true);
  });

  it("no credits when compOffOnHolidayWork is false", () => {
    const { compOffCredits } = gen({
      employees: [employee("a", "Anil Kumar")],
      brands: [chai],
      processes: [cs365],
      assignments: [assign("a", "p-cs")],
      holidays: [holiday("2025-12-25")],
      settings: { compOffOnHolidayWork: false },
    });
    expect(compOffCredits).toEqual([]);
  });

  it("no credit for working a Sunday when the employee's process is closed", () => {
    const { compOffCredits } = gen({
      employees: [employee("p", "Priya Nair")],
      brands: [brand("b", "Desi Crunch")],
      processes: [process("pr", "b", "CS", "OFF_SUN_AND_HOLIDAYS")],
      assignments: [assign("p", "pr")],
    });
    expect(compOffCredits).toEqual([]);
  });
});

describe("employee on leave", () => {
  const scenario = {
    employees: [employee("a", "Anil Kumar"), employee("b", "Bhavna Joshi")],
    brands: [chai],
    processes: [cs365],
    assignments: [assign("a", "p-cs"), assign("b", "p-cs")],
  };

  it("approved leave days are locked as LEAVE and nobody else is off those days", () => {
    const { entries, issues } = gen({ ...scenario, leaves: [approvedLeave("a", "2025-12-10", "2025-12-12")] });
    expect(datesWith(entries, "a", "LEAVE")).toEqual(["2025-12-10", "2025-12-11", "2025-12-12"]);
    const offB = datesWith(entries, "b", "WEEKLY_OFF");
    expect(offB.some((d) => d >= "2025-12-10" && d <= "2025-12-12")).toBe(false);
    expect(hard(issues)).toEqual([]);
  });

  it("COMP_OFF leave becomes COMP_OFF; REQUESTED leave is ignored", () => {
    const { entries } = gen({
      ...scenario,
      leaves: [
        { ...approvedLeave("a", "2025-12-03"), type: "COMP_OFF" },
        { ...approvedLeave("b", "2025-12-17"), status: "REQUESTED" },
      ],
    });
    expect(datesWith(entries, "a", "COMP_OFF")).toEqual(["2025-12-03"]);
    expect(entries.find((e) => e.employeeId === "b" && e.date === "2025-12-17")?.status).not.toBe("LEAVE");
  });

  it("leave stays even when it leaves a gap the repair pass cannot fix", () => {
    const { entries, issues } = gen({
      employees: [employee("rohan", "Rohan Mehta")],
      brands: [chai],
      processes: [cs365],
      assignments: [assign("rohan", "p-cs")],
      leaves: [approvedLeave("rohan", "2025-12-10")],
    });
    expect(datesWith(entries, "rohan", "LEAVE")).toEqual(["2025-12-10"]);
    expect(issues.find((i) => i.date === "2025-12-10")).toMatchObject({
      type: "LEAVE_VS_COVERAGE",
      message: "Chai Tales (CS) has no coverage on Wed 10 Dec. Rohan Mehta is on approved leave.",
    });
  });

  it("manual edits (lockedEntries) are kept, marked isManual, and count toward the weekly off", () => {
    const { entries } = gen({
      ...scenario,
      lockedEntries: [{ employeeId: "a", date: "2025-12-03", status: "WEEKLY_OFF", isManual: true }],
    });
    const cell = entries.find((e) => e.employeeId === "a" && e.date === "2025-12-03");
    expect(cell).toEqual({ employeeId: "a", date: "2025-12-03", status: "WEEKLY_OFF", isManual: true });
    const firstWeek = datesWith(entries, "a", "WEEKLY_OFF").filter((d) => d <= "2025-12-07");
    expect(firstWeek).toEqual(["2025-12-03"]); // no second weekly off added that week
    expect(entries.filter((e) => e.isManual)).toHaveLength(1);
  });

  it("rejects locked entries for unknown employees or dates outside the month", () => {
    expect(() =>
      gen({ ...scenario, lockedEntries: [{ employeeId: "zz", date: "2025-12-03", status: "WORKING", isManual: true }] }),
    ).toThrow(/not an active employee/);
    expect(() =>
      gen({ ...scenario, lockedEntries: [{ employeeId: "a", date: "2026-01-03", status: "WORKING", isManual: true }] }),
    ).toThrow(/not in this roster's month/);
  });
});

describe("inactive employees", () => {
  it("get no entries and are not counted", () => {
    const { entries } = gen({
      employees: [employee("a", "Anil Kumar"), employee("x", "Ex Employee", { active: false })],
      brands: [chai],
      processes: [cs365],
      assignments: [assign("a", "p-cs"), assign("x", "p-cs")],
    });
    expect(entries.some((e) => e.employeeId === "x")).toBe(false);
    expect(entries).toHaveLength(31);
  });
});

describe("determinism", () => {
  const scenario = {
    employees: [
      employee("a", "Anil Kumar", { preferredOffDays: [0] }),
      employee("b", "Bhavna Joshi"),
      employee("c", "Chetan Rao"),
    ],
    brands: [chai, brand("b2", "Desi Crunch")],
    processes: [cs365, process("p2", "b2", "ACC", "OFF_SUN_AND_HOLIDAYS")],
    assignments: [assign("a", "p-cs"), assign("b", "p-cs"), assign("c", "p2"), { ...assign("c", "p-cs"), role: "BACKUP" as const }],
    leaves: [approvedLeave("b", "2025-12-15", "2025-12-16")],
    holidays: [holiday("2025-12-25")],
  };

  it("same input gives the same output", () => {
    expect(gen(scenario)).toEqual(gen(scenario));
  });

  it("input order does not matter", () => {
    const shuffled = {
      ...scenario,
      employees: [...scenario.employees].reverse(),
      assignments: [...scenario.assignments].reverse(),
      processes: [...scenario.processes].reverse(),
    };
    expect(gen(shuffled)).toEqual(gen(scenario));
  });

  it("does not mutate its input", () => {
    const copy = structuredClone(scenario);
    gen(scenario);
    expect(scenario).toEqual(copy);
  });
});
