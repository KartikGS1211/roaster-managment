import { describe, expect, it } from "vitest";
import { buildDemand } from "@/lib/scheduler/demand";
import { validateRoster } from "@/lib/validator/validate";
import {
  approvedLeave,
  assign,
  brand,
  employee,
  except,
  MONTH,
  NO_LIMITS,
  offOn,
  process,
  saturdayRule,
  schedule,
  SETTINGS,
  validate,
  workAll,
} from "./fixtures";

const SUN = 0;
const MON = 1;
const TUE = 2;
const SAT = 6;

// ── Coverage ──

describe("single employee on an ALL_365 brand (Chai Tales)", () => {
  const chai = brand("b-chai", "Chai Tales");
  const cs = process("p-cs", "b-chai", "CS", "ALL_365");

  it("working every day: no issues", () => {
    // Loose limits: with real limits, working 31 days straight breaks the rest rules (tested below).
    const rohan = employee("rohan", "Rohan Mehta", NO_LIMITS);
    const issues = validate({
      employees: [rohan],
      brands: [chai],
      processes: [cs],
      assignments: [assign("rohan", "p-cs")],
      entries: schedule("rohan", workAll),
    });
    expect(issues).toEqual([]);
  });

  it("with one day of approved leave: one LEAVE_VS_COVERAGE issue naming the employee", () => {
    const rohan = employee("rohan", "Rohan Mehta", NO_LIMITS);
    const issues = validate({
      employees: [rohan],
      brands: [chai],
      processes: [cs],
      assignments: [assign("rohan", "p-cs")],
      entries: schedule("rohan", except(workAll, { "2025-12-10": "LEAVE" })),
      leaves: [approvedLeave("rohan", "2025-12-10")],
    });
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: "HARD",
      type: "LEAVE_VS_COVERAGE",
      processId: "p-cs",
      brandId: "b-chai",
      date: "2025-12-10",
      employeeIds: ["rohan"],
      message: "Chai Tales (CS) has no coverage on Wed 10 Dec. Rohan Mehta is on approved leave.",
      suggestions: [],
    });
  });

  it("a leave that is only REQUESTED is not 'approved leave': plain NO_COVERAGE", () => {
    const rohan = employee("rohan", "Rohan Mehta", NO_LIMITS);
    const issues = validate({
      employees: [rohan],
      brands: [chai],
      processes: [cs],
      assignments: [assign("rohan", "p-cs")],
      entries: schedule("rohan", except(workAll, { "2025-12-10": "LEAVE" })),
      leaves: [{ ...approvedLeave("rohan", "2025-12-10"), status: "REQUESTED" }],
    });
    expect(issues.map((i) => i.type)).toEqual(["NO_COVERAGE"]);
    expect(issues[0].message).toBe("Chai Tales (CS) has no coverage on Wed 10 Dec.");
  });

  it("with real limits, every weekly off leaves the brand uncovered (the core conflict)", () => {
    const rohan = employee("rohan", "Rohan Mehta"); // limit 6 days, 1 weekly off
    const issues = validate({
      employees: [rohan],
      brands: [chai],
      processes: [cs],
      assignments: [assign("rohan", "p-cs")],
      entries: schedule("rohan", offOn(SUN)),
    });
    expect(issues.map((i) => [i.type, i.date])).toEqual([
      ["NO_COVERAGE", "2025-12-07"],
      ["NO_COVERAGE", "2025-12-14"],
      ["NO_COVERAGE", "2025-12-21"],
      ["NO_COVERAGE", "2025-12-28"],
    ]);
    expect(issues[0].message).toBe("Chai Tales (CS) has no coverage on Sun 7 Dec.");
    expect(issues[0].employeeIds).toEqual(["rohan"]);
  });
});

describe("process closed on Sundays", () => {
  it("employee off on Sundays: no issues", () => {
    const issues = validate({
      employees: [employee("priya", "Priya Nair")],
      brands: [brand("b1", "Desi Crunch")],
      processes: [process("p1", "b1", "CS", "OFF_SUN_AND_HOLIDAYS")],
      assignments: [assign("priya", "p1")],
      entries: schedule("priya", offOn(SUN)),
    });
    expect(issues).toEqual([]);
  });

  it("closed holidays need no coverage either", () => {
    const issues = validate({
      employees: [employee("priya", "Priya Nair")],
      brands: [brand("b1", "Desi Crunch")],
      processes: [process("p1", "b1", "CS", "OFF_SUN_AND_HOLIDAYS")],
      assignments: [assign("priya", "p1")],
      holidays: [{ id: "h1", date: "2025-12-25", name: "Christmas" }],
      entries: schedule("priya", except(offOn(SUN), { "2025-12-25": "HOLIDAY" })),
    });
    expect(issues).toEqual([]);
  });
});

describe("process needing 2 people on Saturdays (Glow Ritual CS)", () => {
  const glow = brand("b-glow", "Glow Ritual");
  const cs = process("p-cs", "b-glow", "CS", "ALL_365");
  const base = {
    employees: [employee("pooja", "Pooja Saxena"), employee("sid", "Siddharth Bhat")],
    brands: [glow],
    processes: [cs],
    assignments: [assign("pooja", "p-cs"), assign("sid", "p-cs")],
    coverageRules: [saturdayRule("p-cs", 2)],
  };

  it("only 1 working on Saturday: UNDER_STAFFED", () => {
    const issues = validate({
      ...base,
      entries: [...schedule("pooja", offOn(SUN)), ...schedule("sid", offOn(SAT))],
    });
    expect(issues.map((i) => [i.type, i.date])).toEqual([
      ["UNDER_STAFFED", "2025-12-06"],
      ["UNDER_STAFFED", "2025-12-13"],
      ["UNDER_STAFFED", "2025-12-20"],
      ["UNDER_STAFFED", "2025-12-27"],
    ]);
    expect(issues[0]).toMatchObject({
      severity: "HARD",
      processId: "p-cs",
      brandId: "b-glow",
      employeeIds: ["sid"],
      message: "Glow Ritual (CS) needs 2 people on Sat 6 Dec but only 1 is working.",
    });
  });

  it("short-staffed because a colleague is on leave: LEAVE_VS_COVERAGE, not UNDER_STAFFED", () => {
    const issues = validate({
      ...base,
      entries: [
        ...schedule("pooja", except(offOn(SUN), { "2025-12-13": "LEAVE" })),
        ...schedule("sid", offOn(MON)),
      ],
      leaves: [approvedLeave("pooja", "2025-12-13")],
    });
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      type: "LEAVE_VS_COVERAGE",
      date: "2025-12-13",
      employeeIds: ["pooja"],
      message: "Glow Ritual (CS) needs 2 people on Sat 13 Dec but only 1 is working. Pooja Saxena is on approved leave.",
    });
  });

  it("both on leave the same day: one issue for the process that names both people", () => {
    const issues = validate({
      ...base,
      entries: [
        ...schedule("pooja", except(offOn(SUN), { "2025-12-17": "LEAVE" })),
        ...schedule("sid", except(offOn(MON), { "2025-12-17": "LEAVE" })),
      ],
      leaves: [approvedLeave("pooja", "2025-12-17"), approvedLeave("sid", "2025-12-17")],
    });
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toBe(
      "Glow Ritual (CS) has no coverage on Wed 17 Dec. Pooja Saxena and Siddharth Bhat are on approved leave.",
    );
    expect(issues[0].employeeIds).toEqual(["pooja", "sid"]);
  });
});

describe("one employee on two brands (Kavya)", () => {
  const brands = [brand("b-tulsi", "Tulsi Leaf"), brand("b-mitti", "Mitti Pots")];
  const processes = [
    process("p-tulsi", "b-tulsi", "CS", "OFF_SUN_AND_HOLIDAYS"),
    process("p-mitti", "b-mitti", "CS", "OFF_SUN_AND_HOLIDAYS"),
  ];

  it("taking leave creates one issue for each brand", () => {
    const issues = validate({
      employees: [employee("kavya", "Kavya Sharma")],
      brands,
      processes,
      assignments: [assign("kavya", "p-tulsi", 50), assign("kavya", "p-mitti", 50)],
      entries: schedule("kavya", except(offOn(SUN), { "2025-12-10": "LEAVE" })),
      leaves: [approvedLeave("kavya", "2025-12-10")],
    });
    expect(issues).toHaveLength(2);
    expect(issues.every((i) => i.type === "LEAVE_VS_COVERAGE" && i.date === "2025-12-10")).toBe(true);
    expect(issues.map((i) => i.brandId).sort()).toEqual(["b-mitti", "b-tulsi"]);
    expect(issues.map((i) => i.message).sort()).toEqual([
      "Mitti Pots (CS) has no coverage on Wed 10 Dec. Kavya Sharma is on approved leave.",
      "Tulsi Leaf (CS) has no coverage on Wed 10 Dec. Kavya Sharma is on approved leave.",
    ]);
  });

  it("allocations adding up to more than 100% on a day both are open: DOUBLE_BOOKED", () => {
    const issues = validate({
      employees: [employee("kavya", "Kavya Sharma")],
      brands,
      processes,
      assignments: [assign("kavya", "p-tulsi", 100), assign("kavya", "p-mitti", 100)],
      entries: schedule("kavya", offOn(SUN)),
    });
    const doubles = issues.filter((i) => i.type === "DOUBLE_BOOKED");
    expect(doubles).toHaveLength(27); // every Mon–Sat in December
    expect(doubles[0]).toMatchObject({
      severity: "HARD",
      date: "2025-12-01",
      employeeIds: ["kavya"],
      // Processes listed in a fixed order (by process id), whatever the input order.
      message: "Kavya Sharma is booked for 200% on Mon 1 Dec: Mitti Pots (CS) 100% and Tulsi Leaf (CS) 100%. The total should be 100% or less.",
    });
    expect(doubles[0].processId).toBeUndefined();
  });

  it("allocations within 100% are fine", () => {
    const issues = validate({
      employees: [employee("kavya", "Kavya Sharma")],
      brands,
      processes,
      assignments: [assign("kavya", "p-tulsi", 50), assign("kavya", "p-mitti", 50)],
      entries: schedule("kavya", offOn(SUN)),
    });
    expect(issues).toEqual([]);
  });

  it("only processes open that day count toward the total", () => {
    // Tulsi runs ALL_365, Mitti is closed on Sundays: on Sundays Kavya only serves Tulsi.
    const issues = validate({
      employees: [employee("kavya", "Kavya Sharma", NO_LIMITS)],
      brands,
      processes: [process("p-tulsi", "b-tulsi", "CS", "ALL_365"), processes[1]],
      assignments: [assign("kavya", "p-tulsi", 100), assign("kavya", "p-mitti", 100)],
      entries: schedule("kavya", workAll),
    });
    const doubleDates = issues.filter((i) => i.type === "DOUBLE_BOOKED").map((i) => i.date);
    expect(doubleDates).not.toContain("2025-12-07");
    expect(doubleDates).toContain("2025-12-08");
  });
});

describe("process with nobody assigned", () => {
  it("is NO_COVERAGE every open day, with an explanation", () => {
    const issues = validate({
      employees: [],
      brands: [brand("b1", "Orphan Brand")],
      processes: [process("p1", "b1", "NDR", "OFF_SUN_AND_HOLIDAYS")],
      entries: [],
    });
    expect(issues).toHaveLength(27);
    expect(issues[0]).toMatchObject({
      type: "NO_COVERAGE",
      employeeIds: [],
      message: "Orphan Brand (NDR) has no coverage on Mon 1 Dec. No one is assigned to this process.",
    });
  });
});

// ── Working-time rules ──

describe("MAX_CONSECUTIVE_DAYS", () => {
  const rest = (dates: string[]) => except(offOn(SUN), Object.fromEntries(dates.map((d) => [d, "WEEKLY_OFF" as const])));

  it("8 working days in a row with a limit of 6: one issue for the run", () => {
    // Works Mon 1 – Mon 8 (Sunday the 7th is worked), then the usual Sundays off.
    const pattern = except(offOn(SUN), { "2025-12-07": "WORKING", "2025-12-09": "WEEKLY_OFF" });
    const issues = validate({ employees: [employee("amit", "Amit Verma")], entries: schedule("amit", pattern) });
    const runs = issues.filter((i) => i.type === "MAX_CONSECUTIVE_DAYS");
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({
      severity: "HARD",
      date: "2025-12-07", // first day over the limit
      employeeIds: ["amit"],
      message: "Amit Verma works 8 days in a row (Mon 1 Dec – Mon 8 Dec); the limit is 6.",
    });
  });

  it("exactly the limit is allowed; one more day is not", () => {
    const sixDays = validate({ employees: [employee("amit", "Amit Verma")], entries: schedule("amit", rest([])) });
    expect(sixDays.filter((i) => i.type === "MAX_CONSECUTIVE_DAYS")).toEqual([]);

    const sevenDays = validate({
      employees: [employee("amit", "Amit Verma")],
      entries: schedule("amit", except(rest(["2025-12-08"]), { "2025-12-07": "WORKING" })),
    });
    expect(sevenDays.filter((i) => i.type === "MAX_CONSECUTIVE_DAYS")).toHaveLength(1);
  });

  it("uses each employee's own limit", () => {
    const entries = schedule("amit", except(offOn(SUN), { "2025-12-07": "WORKING" })); // 13-day run
    const strict = validate({ employees: [employee("amit", "Amit Verma", { maxConsecutiveWorkDays: 6 })], entries });
    const loose = validate({ employees: [employee("amit", "Amit Verma", { maxConsecutiveWorkDays: 14 })], entries });
    expect(strict.some((i) => i.type === "MAX_CONSECUTIVE_DAYS")).toBe(true);
    expect(loose.some((i) => i.type === "MAX_CONSECUTIVE_DAYS")).toBe(false);
  });

  it("LEAVE, HOLIDAY and COMP_OFF all break a run", () => {
    const pattern = except(workAll, {
      "2025-12-05": "LEAVE",
      "2025-12-11": "HOLIDAY",
      "2025-12-17": "COMP_OFF",
      "2025-12-23": "WEEKLY_OFF",
      "2025-12-29": "WEEKLY_OFF",
    });
    const issues = validate({ employees: [employee("amit", "Amit Verma", { weeklyOffsPerWeek: 0 })], entries: schedule("amit", pattern) });
    expect(issues).toEqual([]);
  });
});

describe("NO_WEEKLY_OFF", () => {
  const loose = { maxConsecutiveWorkDays: 31 };

  it("a full week with no weekly off is flagged", () => {
    // Sundays off, except Sunday the 14th: week Mon 8 – Sun 14 has no weekly off.
    const issues = validate({
      employees: [employee("swati", "Swati Mishra", loose)],
      entries: schedule("swati", except(offOn(SUN), { "2025-12-14": "WORKING" })),
    });
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: "HARD",
      type: "NO_WEEKLY_OFF",
      date: "2025-12-08",
      employeeIds: ["swati"],
      message: "Swati Mishra has no weekly off in the week Mon 8 Dec – Sun 14 Dec (needs 1).",
    });
  });

  it("partial weeks at the month's edge are skipped", () => {
    // Mon 29 – Wed 31 has no weekly off but is only 3 days long.
    const issues = validate({ employees: [employee("swati", "Swati Mishra", loose)], entries: schedule("swati", offOn(SUN)) });
    expect(issues).toEqual([]);
  });

  it("holidays and leave do not count as weekly offs", () => {
    const issues = validate({
      employees: [employee("swati", "Swati Mishra", loose)],
      entries: schedule("swati", except(offOn(SUN), { "2025-12-14": "HOLIDAY", "2025-12-21": "LEAVE" })),
    });
    expect(issues.map((i) => [i.type, i.date])).toEqual([
      ["NO_WEEKLY_OFF", "2025-12-08"],
      ["NO_WEEKLY_OFF", "2025-12-15"],
    ]);
  });

  it("uses the employee's weeklyOffsPerWeek", () => {
    const issues = validate({
      employees: [employee("swati", "Swati Mishra", { ...loose, weeklyOffsPerWeek: 2 })],
      entries: schedule("swati", offOn(SUN)),
    });
    expect(issues).toHaveLength(4);
    expect(issues[0].message).toBe("Swati Mishra has only 1 weekly off in the week Mon 1 Dec – Sun 7 Dec (needs 2).");
  });

  it("employees with no entries this month are not on the roster and are not checked", () => {
    const issues = validate({
      employees: [employee("ananya", "Ananya Iyer", { isPodLead: true }), employee("swati", "Swati Mishra")],
      entries: schedule("swati", offOn(SUN)),
    });
    expect(issues).toEqual([]);
  });
});

describe("PREFERENCE_VIOLATED", () => {
  // Priya and Rohan share an ALL_365 process; Priya prefers Sundays off but takes Mondays off.
  const scenario = {
    employees: [employee("priya", "Priya Nair", { preferredOffDays: [SUN] }), employee("rohan", "Rohan Mehta")],
    brands: [brand("b1", "Desi Crunch")],
    processes: [process("p1", "b1", "CS", "ALL_365")],
    assignments: [assign("priya", "p1"), assign("rohan", "p1")],
    entries: [...schedule("priya", offOn(MON)), ...schedule("rohan", offOn(TUE))],
  };

  it("working on a preferred off day is SOFT only, never HARD", () => {
    const issues = validate(scenario);
    expect(issues).toHaveLength(4);
    expect(issues.every((i) => i.severity === "SOFT" && i.type === "PREFERENCE_VIOLATED")).toBe(true);
    expect(issues.some((i) => i.severity === "HARD")).toBe(false);
    expect(issues[0]).toMatchObject({
      date: "2025-12-07",
      employeeIds: ["priya"],
      message: "Priya Nair prefers Sundays off but is working on Sun 7 Dec.",
    });
  });

  it("not flagged when the employee is off on their preferred day", () => {
    const issues = validate({ ...scenario, entries: [...schedule("priya", offOn(SUN)), ...schedule("rohan", offOn(TUE))] });
    expect(issues).toEqual([]);
  });

  it("is listed after HARD issues on the same date", () => {
    // Sundays need 2 people but Rohan is off on Sundays: Priya works alone (UNDER_STAFFED, HARD)
    // and that Sunday is her preferred day off (PREFERENCE_VIOLATED, SOFT).
    const issues = validate({
      ...scenario,
      coverageRules: [{ id: "sun2", processId: "p1", dayOfWeek: SUN, date: null, minStaff: 2 }],
      entries: [...schedule("priya", offOn(MON)), ...schedule("rohan", offOn(SUN))],
    });
    const sunday = issues.filter((i) => i.date === "2025-12-07");
    expect(sunday.map((i) => [i.severity, i.type])).toEqual([
      ["HARD", "UNDER_STAFFED"],
      ["SOFT", "PREFERENCE_VIOLATED"],
    ]);
  });
});

// ── Behaviour of the whole function ──

describe("validateRoster", () => {
  const input = () => {
    const processes = [process("p1", "b1", "CS", "ALL_365")];
    return {
      month: MONTH,
      employees: [employee("rohan", "Rohan Mehta")],
      assignments: [assign("rohan", "p1")],
      processes,
      brands: [brand("b1", "Chai Tales")],
      demand: buildDemand({ processes, coverageRules: [], holidays: [], month: MONTH }),
      entries: schedule("rohan", except(offOn(SUN), { "2025-12-10": "LEAVE" })),
      leaves: [approvedLeave("rohan", "2025-12-10")],
      settings: SETTINGS,
    };
  };

  it("sorts issues by date, then HARD before SOFT", () => {
    const issues = validateRoster(input());
    const dates = issues.map((i) => i.date!);
    expect(dates).toEqual([...dates].sort());
  });

  it("is deterministic, with unique stable ids, and does not mutate its input", () => {
    const data = input();
    const snapshot = structuredClone(data);
    const first = validateRoster(data);
    expect(validateRoster(data)).toEqual(first);
    expect(data).toEqual(snapshot);
    expect(new Set(first.map((i) => i.id)).size).toBe(first.length);
    expect(first.find((i) => i.type === "LEAVE_VS_COVERAGE")?.id).toBe("LEAVE_VS_COVERAGE|p1|2025-12-10");
  });

  it("refuses demand built for a different month instead of reporting no issues", () => {
    const data = input();
    data.demand = buildDemand({ processes: data.processes, coverageRules: [], holidays: [], month: "2026-01" });
    expect(() => validateRoster(data)).toThrow(/was it built for this month/);
  });

  it("refuses unknown processes, brands and employees", () => {
    expect(() => validateRoster({ ...input(), processes: [] })).toThrow(/Unknown process "p1"/);
    expect(() => validateRoster({ ...input(), brands: [] })).toThrow(/Unknown brand "b1"/);
    expect(() => validateRoster({ ...input(), employees: [] })).toThrow(/Unknown employee "rohan"/);
  });

  it("refuses two entries for the same employee and date", () => {
    const data = input();
    data.entries.push({ employeeId: "rohan", date: "2025-12-01", status: "WORKING", isManual: true });
    expect(() => validateRoster(data)).toThrow(/Two roster entries/);
  });
});
