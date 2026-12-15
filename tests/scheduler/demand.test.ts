import { describe, expect, it } from "vitest";
import { buildDemand, isProcessOpen } from "@/lib/scheduler/demand";
import type { CalendarType, CoverageRule, Holiday, Process, Weekday } from "@/lib/types";

// January 2027: Friday the 1st. Sundays: 3, 10, 17, 24, 31. Saturdays: 2, 9, 16, 23, 30.
const JAN = "2027-01";

function proc(calendarType: CalendarType, minStaffDefault = 1, id = "p1"): Process {
  return { id, brandId: "b1", name: "CS", calendarType, minStaffDefault };
}

let ruleSeq = 0;
function weekdayRule(dayOfWeek: Weekday, minStaff: number, processId = "p1"): CoverageRule {
  return { id: `r${++ruleSeq}`, processId, dayOfWeek, date: null, minStaff };
}
function dateRule(date: string, minStaff: number, processId = "p1"): CoverageRule {
  return { id: `r${++ruleSeq}`, processId, dayOfWeek: null, date, minStaff };
}
function holidays(...dates: string[]): Holiday[] {
  return dates.map((date, i) => ({ id: `h${i}`, date, name: `Holiday ${i}` }));
}

/** Demand for a single process "p1". */
function demandFor(process: Process, opts: { rules?: CoverageRule[]; hols?: Holiday[]; month?: string } = {}) {
  const demand = buildDemand({
    processes: [process],
    coverageRules: opts.rules ?? [],
    holidays: opts.hols ?? [],
    month: opts.month ?? JAN,
  });
  return demand[process.id];
}

const openDays = (d: Record<string, number>) => Object.keys(d).filter((date) => d[date] > 0);

describe("buildDemand: calendar types", () => {
  const hols = holidays("2027-01-01", "2027-01-26"); // Friday, Tuesday

  it("ALL_365 is open every day, including Sundays and holidays", () => {
    const d = demandFor(proc("ALL_365", 2), { hols });
    expect(Object.keys(d)).toHaveLength(31);
    expect(Object.values(d).every((n) => n === 2)).toBe(true);
    expect(d["2027-01-03"]).toBe(2); // Sunday
    expect(d["2027-01-26"]).toBe(2); // holiday
  });

  it("ALL_EXCEPT_HOLIDAYS is closed only on holidays", () => {
    const d = demandFor(proc("ALL_EXCEPT_HOLIDAYS"), { hols });
    expect(d["2027-01-01"]).toBe(0);
    expect(d["2027-01-26"]).toBe(0);
    expect(d["2027-01-03"]).toBe(1); // Sunday is a working day
    expect(openDays(d)).toHaveLength(29);
  });

  it("OFF_SUN_AND_HOLIDAYS is closed on Sundays and holidays", () => {
    const d = demandFor(proc("OFF_SUN_AND_HOLIDAYS"), { hols });
    for (const sunday of ["2027-01-03", "2027-01-10", "2027-01-17", "2027-01-24", "2027-01-31"]) {
      expect(d[sunday]).toBe(0);
    }
    expect(d["2027-01-01"]).toBe(0);
    expect(d["2027-01-26"]).toBe(0);
    expect(d["2027-01-02"]).toBe(1); // Saturday is open
    expect(openDays(d)).toHaveLength(31 - 5 - 2);
  });

  it("CUSTOM with no rules is closed every day", () => {
    const d = demandFor(proc("CUSTOM", 3));
    expect(Object.keys(d)).toHaveLength(31);
    expect(openDays(d)).toHaveLength(0);
  });

  it("CUSTOM is open only where a rule applies, with the rule's count", () => {
    const d = demandFor(proc("CUSTOM", 3), {
      rules: [weekdayRule(1, 1), dateRule("2027-01-15", 2)], // Mondays + Friday the 15th
      hols,
    });
    expect(openDays(d)).toEqual(["2027-01-04", "2027-01-11", "2027-01-15", "2027-01-18", "2027-01-25"]);
    expect(d["2027-01-04"]).toBe(1);
    expect(d["2027-01-15"]).toBe(2);
  });

  it("CUSTOM ignores the holiday list: its rules alone decide", () => {
    const d = demandFor(proc("CUSTOM"), { rules: [weekdayRule(2, 1)], hols }); // Tuesdays
    expect(d["2027-01-26"]).toBe(1); // a Tuesday holiday is still open
  });
});

describe("buildDemand: a holiday falling on a Sunday", () => {
  const hols = holidays("2027-01-17"); // Sunday

  it("closes ALL_EXCEPT_HOLIDAYS that Sunday", () => {
    const d = demandFor(proc("ALL_EXCEPT_HOLIDAYS"), { hols });
    expect(d["2027-01-17"]).toBe(0);
    expect(d["2027-01-10"]).toBe(1); // other Sundays open
  });

  it("keeps ALL_365 open", () => {
    expect(demandFor(proc("ALL_365"), { hols })["2027-01-17"]).toBe(1);
  });

  it("counts as one closed day (not two) for OFF_SUN_AND_HOLIDAYS", () => {
    const d = demandFor(proc("OFF_SUN_AND_HOLIDAYS"), { hols });
    expect(d["2027-01-17"]).toBe(0);
    expect(openDays(d)).toHaveLength(31 - 5); // only the 5 Sundays are closed
  });
});

describe("buildDemand: required staff precedence", () => {
  it("a weekday rule overrides the default", () => {
    // Case 5 from the seed: 2 staff on Saturdays and Sundays.
    const d = demandFor(proc("ALL_365", 1), { rules: [weekdayRule(6, 2), weekdayRule(0, 2)] });
    expect(d["2027-01-02"]).toBe(2); // Saturday
    expect(d["2027-01-03"]).toBe(2); // Sunday
    expect(d["2027-01-04"]).toBe(1); // Monday falls back to default
  });

  it("a date rule overrides a weekday rule", () => {
    const d = demandFor(proc("ALL_365", 1), {
      rules: [weekdayRule(6, 2), dateRule("2027-01-16", 4)], // Saturdays = 2, but Saturday the 16th = 4
    });
    expect(d["2027-01-16"]).toBe(4);
    expect(d["2027-01-09"]).toBe(2);
  });

  it("a date rule overrides the default", () => {
    const d = demandFor(proc("ALL_EXCEPT_HOLIDAYS", 1), { rules: [dateRule("2027-01-20", 3)] });
    expect(d["2027-01-20"]).toBe(3);
    expect(d["2027-01-21"]).toBe(1);
  });

  it("a rule with minStaff 0 closes the process that day", () => {
    const d = demandFor(proc("ALL_365", 2), { rules: [dateRule("2027-01-05", 0), weekdayRule(3, 0)] });
    expect(d["2027-01-05"]).toBe(0); // date rule
    expect(d["2027-01-06"]).toBe(0); // Wednesday rule
    expect(d["2027-01-07"]).toBe(2);
  });

  it("a date rule of 0 closes a day even when its weekday has a rule", () => {
    // Saturdays need 2, but Saturday the 16th is closed.
    const d = demandFor(proc("ALL_365", 1), { rules: [weekdayRule(6, 2), dateRule("2027-01-16", 0)] });
    expect(d["2027-01-16"]).toBe(0);
    expect(d["2027-01-09"]).toBe(2); // other Saturdays keep the weekday rule
    expect(d["2027-01-23"]).toBe(2);
  });

  it("CUSTOM: a date rule overrides its weekday rule", () => {
    // Mondays need 1; Monday the 11th needs 3; Monday the 18th is closed.
    const d = demandFor(proc("CUSTOM", 5), {
      rules: [weekdayRule(1, 1), dateRule("2027-01-11", 3), dateRule("2027-01-18", 0)],
    });
    expect(d["2027-01-04"]).toBe(1);
    expect(d["2027-01-11"]).toBe(3);
    expect(d["2027-01-18"]).toBe(0);
    expect(d["2027-01-25"]).toBe(1);
    expect(openDays(d)).toEqual(["2027-01-04", "2027-01-11", "2027-01-25"]); // minStaffDefault (5) never used
  });

  it("rules do not open a day the calendar closes", () => {
    const d = demandFor(proc("OFF_SUN_AND_HOLIDAYS", 1), {
      rules: [weekdayRule(0, 2), dateRule("2027-01-26", 3)],
      hols: holidays("2027-01-26"),
    });
    expect(d["2027-01-03"]).toBe(0); // Sunday rule ignored
    expect(d["2027-01-26"]).toBe(0); // holiday stays closed
  });

  it("rules only affect their own process", () => {
    const demand = buildDemand({
      processes: [proc("ALL_365", 1, "p1"), proc("ALL_365", 1, "p2")],
      coverageRules: [dateRule("2027-01-05", 5, "p1")],
      holidays: [],
      month: JAN,
    });
    expect(demand.p1["2027-01-05"]).toBe(5);
    expect(demand.p2["2027-01-05"]).toBe(1);
  });
});

describe("buildDemand: leap-year February", () => {
  it("covers all 29 days of February 2028", () => {
    const d = demandFor(proc("OFF_SUN_AND_HOLIDAYS"), { month: "2028-02" });
    expect(Object.keys(d)).toHaveLength(29);
    expect(d["2028-02-29"]).toBe(1); // Tuesday
    // Sundays in Feb 2028: 6, 13, 20, 27
    expect(openDays(d)).toHaveLength(29 - 4);
  });

  it("applies a date rule on 29 February", () => {
    const d = demandFor(proc("ALL_365"), { month: "2028-02", rules: [dateRule("2028-02-29", 3)] });
    expect(d["2028-02-29"]).toBe(3);
  });
});

describe("buildDemand: invalid input fails loudly", () => {
  it("rejects a rule with both date and weekday, or neither", () => {
    const both: CoverageRule = { id: "x", processId: "p1", dayOfWeek: 1, date: "2027-01-04", minStaff: 1 };
    const neither: CoverageRule = { id: "y", processId: "p1", dayOfWeek: null, date: null, minStaff: 1 };
    expect(() => demandFor(proc("ALL_365"), { rules: [both] })).toThrow(/exactly one/);
    expect(() => demandFor(proc("ALL_365"), { rules: [neither] })).toThrow(/exactly one/);
  });

  it("rejects negative or fractional minStaff", () => {
    expect(() => demandFor(proc("ALL_365"), { rules: [weekdayRule(1, -1)] })).toThrow(/invalid minStaff/);
    expect(() => demandFor(proc("ALL_365"), { rules: [weekdayRule(1, 1.5)] })).toThrow(/invalid minStaff/);
  });

  it("rejects two rules for the same weekday or the same date", () => {
    expect(() => demandFor(proc("ALL_365"), { rules: [weekdayRule(1, 1), weekdayRule(1, 2)] })).toThrow(
      /two coverage rules for weekday 1/,
    );
    expect(() =>
      demandFor(proc("ALL_365"), { rules: [dateRule("2027-01-04", 1), dateRule("2027-01-04", 2)] }),
    ).toThrow(/two coverage rules for date 2027-01-04/);
  });
});

describe("isProcessOpen", () => {
  const demand = buildDemand({
    processes: [proc("OFF_SUN_AND_HOLIDAYS")],
    coverageRules: [],
    holidays: holidays("2027-01-26"),
    month: JAN,
  });

  it("is true on open days and false on closed days", () => {
    expect(isProcessOpen(demand, "p1", "2027-01-04")).toBe(true); // Monday
    expect(isProcessOpen(demand, "p1", "2027-01-03")).toBe(false); // Sunday
    expect(isProcessOpen(demand, "p1", "2027-01-26")).toBe(false); // holiday
  });

  it("throws for an unknown process or a date outside the month", () => {
    expect(() => isProcessOpen(demand, "nope", "2027-01-04")).toThrow(/not part of this month/);
    expect(() => isProcessOpen(demand, "p1", "2027-02-01")).toThrow(/not part of this month/);
  });
});

describe("buildDemand: purity", () => {
  it("does not mutate its inputs and returns the same result for the same input", () => {
    const input = {
      processes: [proc("ALL_365")],
      coverageRules: [weekdayRule(0, 2)],
      holidays: holidays("2027-01-26"),
      month: JAN,
    };
    const snapshot = structuredClone(input);
    const first = buildDemand(input);
    expect(input).toEqual(snapshot);
    expect(buildDemand(input)).toEqual(first);
  });
});
