import { describe, expect, it } from "vitest";
import { buildDemand } from "@/lib/scheduler/demand";
import { regenerateDates, weeksTouching } from "@/lib/scheduler/regenerate";
import type { Employee, RosterEntry } from "@/lib/types";
import { validateRoster } from "@/lib/validator/validate";
import { MONTH, SETTINGS, approvedLeave, assign, brand, employee, process } from "../validator/fixtures";
import { gen } from "./generate-helpers";

// Two people share one 365-day process that needs 1 a day. Asha takes a day of leave on a day
// Vikram has his weekly off, which leaves a coverage gap.
const brands = [brand("b", "Brand")];
const processes = [process("p", "b", "CS", "ALL_365")];
const assignments = [assign("a", "p"), assign("v", "p")];
const demand = buildDemand({ processes, coverageRules: [], holidays: [], month: MONTH });

function setup(vikram: Partial<Employee>) {
  const employees = [employee("a", "Asha"), employee("v", "Vikram", vikram)];
  const input = { month: MONTH, employees, assignments, processes, brands, demand, holidays: [], settings: SETTINGS };
  const generated = gen({ employees, brands, processes, assignments }).entries;
  const gapDay = generated.find((e) => e.employeeId === "v" && e.status === "WEEKLY_OFF" && e.date >= "2025-12-08" && e.date <= "2025-12-14")!.date;
  const week = new Set(weeksTouching(MONTH, gapDay, gapDay)[0]);
  // A hand edit inside the week that must survive: Asha confirmed WORKING on a day she already works.
  const manualDay = [...week].find((d) => d !== gapDay && generated.some((e) => e.employeeId === "a" && e.date === d && e.status === "WORKING"))!;
  const current: RosterEntry[] = generated.map((e) =>
    e.employeeId === "a" && e.date === gapDay ? { ...e, status: "LEAVE" } : e.employeeId === "a" && e.date === manualDay ? { ...e, isManual: true } : e,
  );
  const leaves = [approvedLeave("a", gapDay)];
  const gaps = (rows: RosterEntry[]) =>
    validateRoster({ ...input, entries: rows, leaves }).filter((i) => i.severity === "HARD" && i.date === gapDay && i.processId === "p");
  return { input: { ...input, leaves }, current, week, gapDay, manualDay, gaps };
}

describe("weeksTouching", () => {
  it("returns the Monday–Sunday weeks that overlap the range", () => {
    expect(weeksTouching(MONTH, "2025-12-14", "2025-12-15").map((w) => [w[0], w.at(-1)])).toEqual([
      ["2025-12-08", "2025-12-14"],
      ["2025-12-15", "2025-12-21"],
    ]);
  });
});

describe("regenerateDates", () => {
  it("closes the gap by moving a weekly off inside the week", () => {
    const s = setup({ maxConsecutiveWorkDays: 12 }); // Vikram's weekly off is free to move
    expect(s.gaps(s.current)).toHaveLength(1);
    const r = regenerateDates(s.input, s.current, s.week);
    expect(r.refused).toBeNull();
    expect(r.changes.length).toBeGreaterThan(0);
    for (const c of r.changes) expect(s.week.has(c.date)).toBe(true);
    expect(s.gaps(r.entries)).toHaveLength(0);
    expect(r.hardAfter).toBeLessThan(r.hardBefore);
  });

  it("keeps manual cells, the leave, and everything outside the week exactly as they were", () => {
    const s = setup({ maxConsecutiveWorkDays: 12 });
    const { entries } = regenerateDates(s.input, s.current, s.week);
    const at = (rows: RosterEntry[], emp: string, date: string) => rows.find((e) => e.employeeId === emp && e.date === date)!;
    expect(at(entries, "a", s.manualDay)).toEqual(at(s.current, "a", s.manualDay));
    expect(at(entries, "a", s.gapDay).status).toBe("LEAVE");
    expect(entries.filter((e) => !s.week.has(e.date))).toEqual(s.current.filter((e) => !s.week.has(e.date)));
  });

  it("changes nothing when the week cannot be improved", () => {
    // With a 6-day limit, Vikram's weekly off can only sit on the gap day: moving it would make
    // him work 7 days in a row across the locked weeks around it.
    const s = setup({});
    const r = regenerateDates(s.input, s.current, s.week);
    expect(r.changes).toEqual([]);
    expect(r.entries).toEqual(s.current);
    expect(r.hardAfter).toBe(r.hardBefore);
    expect(s.gaps(r.entries)).toHaveLength(1); // the gap honestly remains
  });
});
