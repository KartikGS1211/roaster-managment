import { describe, expect, it } from "vitest";
import { getDatesInMonth } from "@/lib/dates";
import type { EntryStatus, RosterEntry } from "@/lib/types";
import {
  brandView,
  coverageState,
  employeeMonth,
  indexRoster,
  offReason,
  processCoverage,
  processSummary,
  type RosterViewInput,
} from "@/lib/rosters/views";

const MONTH = "2027-01"; // Fri 1 Jan … Sun 31 Jan
const dates = getDatesInMonth(MONTH);

/** Everyone WORKING every day, except the given overrides. */
function entries(overrides: Record<string, Record<string, EntryStatus>>, people: string[]): RosterEntry[] {
  return people.flatMap((id) =>
    dates.map((date) => ({ employeeId: id, date, status: overrides[id]?.[date] ?? "WORKING", isManual: date === "2027-01-09" && id === "rohan" })),
  );
}

// Chai Tales: CS (365, needs 1, Rohan primary + Vikram backup) and ACC (closed Sundays, Rohan only).
const input: RosterViewInput = {
  month: MONTH,
  entries: entries(
    {
      rohan: { "2027-01-03": "WEEKLY_OFF", "2027-01-05": "LEAVE", "2027-01-26": "HOLIDAY" },
      vikram: { "2027-01-04": "WEEKLY_OFF", "2027-01-05": "WEEKLY_OFF" },
    },
    ["rohan", "vikram"],
  ),
  demand: {
    cs: Object.fromEntries(dates.map((d) => [d, 1])),
    acc: Object.fromEntries(dates.map((d) => [d, new Date(`${d}T00:00:00Z`).getUTCDay() === 0 || d === "2027-01-26" ? 0 : 1])),
  },
  holidays: [{ date: "2027-01-26", name: "Republic Day" }],
  leaves: [
    { id: "l1", employeeId: "rohan", fromDate: "2027-01-05", toDate: "2027-01-05", type: "SICK", status: "APPROVED", note: null },
    { id: "l2", employeeId: "rohan", fromDate: "2027-01-20", toDate: "2027-01-21", type: "PLANNED", status: "REQUESTED", note: null },
  ],
  assignments: [
    { id: "a1", employeeId: "rohan", processId: "cs", role: "PRIMARY", allocationPercent: 50 },
    { id: "a2", employeeId: "vikram", processId: "cs", role: "BACKUP", allocationPercent: 100 },
    { id: "a3", employeeId: "rohan", processId: "acc", role: "PRIMARY", allocationPercent: 50 },
  ],
  processes: [
    { id: "cs", brandId: "chai", name: "CS", calendarType: "ALL_365", minStaffDefault: 1 },
    { id: "acc", brandId: "chai", name: "ACC", calendarType: "OFF_SUN_AND_HOLIDAYS", minStaffDefault: 1 },
  ],
  brands: [{ id: "chai", name: "Chai Tales", active: true }],
  employees: [
    { id: "rohan", name: "Rohan Mehta" },
    { id: "vikram", name: "Vikram Joshi" },
  ],
  settings: { compOffOnHolidayWork: true },
};
const ix = indexRoster(input);
const day = (pid: string, date: string) => processCoverage(ix, pid).find((d) => d.date === date)!;

describe("coverageState", () => {
  it("is CLOSED, GAP, AT_MIN or SPARE", () => {
    expect(coverageState(0, 3)).toBe("CLOSED");
    expect(coverageState(2, 1)).toBe("GAP");
    expect(coverageState(1, 1)).toBe("AT_MIN");
    expect(coverageState(1, 2)).toBe("SPARE");
  });
});

describe("processCoverage", () => {
  it("counts every working assignee, backups included", () => {
    expect(day("cs", "2027-01-02")).toMatchObject({ required: 1, state: "SPARE" });
    expect(day("cs", "2027-01-02").working.map((w) => w.name)).toEqual(["Rohan Mehta", "Vikram Joshi"]);
  });

  it("is AT_MIN when only one is working, and says why the other is off", () => {
    const d = day("cs", "2027-01-03");
    expect(d.state).toBe("AT_MIN");
    expect(d.working.map((w) => w.name)).toEqual(["Vikram Joshi"]);
    expect(d.off).toEqual([{ employeeId: "rohan", name: "Rohan Mehta", role: "PRIMARY", status: "WEEKLY_OFF", reason: "Weekly off" }]);
  });

  it("is a GAP when nobody is working, with leave and weekly-off reasons", () => {
    const d = day("cs", "2027-01-05");
    expect(d.state).toBe("GAP");
    expect(d.off.map((o) => `${o.name}: ${o.reason}`)).toEqual(["Rohan Mehta: On approved sick leave", "Vikram Joshi: Weekly off"]);
  });

  it("is CLOSED when the process needs nobody, even if people are working", () => {
    expect(day("acc", "2027-01-03")).toMatchObject({ required: 0, state: "CLOSED" });
    expect(day("acc", "2027-01-26")).toMatchObject({ required: 0, state: "CLOSED" });
  });
});

describe("offReason", () => {
  it("names the holiday and handles people missing from the roster", () => {
    expect(offReason(ix, "rohan", "2027-01-26")).toBe("Public holiday (Republic Day)");
    expect(offReason(ix, "someone-else", "2027-01-26")).toBe("Not on this roster (inactive or added later)");
  });
});

describe("processSummary and brandView", () => {
  it("flags a sole resource and lists primaries before backups", () => {
    expect(processSummary(ix, "acc")).toMatchObject({ brandName: "Chai Tales", soleResource: true });
    const cs = processSummary(ix, "cs")!;
    expect(cs.soleResource).toBe(false);
    expect(cs.assignees.map((a) => `${a.name} ${a.role}`)).toEqual(["Rohan Mehta PRIMARY", "Vikram Joshi BACKUP"]);
    expect(processSummary(ix, "nope")).toBeNull();
  });

  it("returns the brand's processes by name, each with 31 days of coverage", () => {
    const view = brandView(ix, "chai");
    expect(view.map((p) => p.name)).toEqual(["ACC", "CS"]);
    expect(view.every((p) => p.coverage.length === 31)).toBe(true);
  });
});

describe("employeeMonth", () => {
  const m = employeeMonth(ix, "rohan");

  it("lays the month out in Monday-first weeks, padding the edges", () => {
    expect(m.weeks).toHaveLength(5);
    expect(m.weeks.every((w) => w.length === 7)).toBe(true);
    expect(m.weeks[0].slice(0, 4)).toEqual([null, null, null, null]); // Mon 28 Dec – Thu 31 Dec
    expect(m.weeks[0][4]).toMatchObject({ date: "2027-01-01", day: 1, status: "WORKING" });
    expect(m.weeks[4][6]).toMatchObject({ date: "2027-01-31" });
  });

  it("marks holidays, approved leave (not requested) and manual edits", () => {
    const flat = m.weeks.flat().filter((d) => d !== null);
    expect(flat.find((d) => d.date === "2027-01-26")).toMatchObject({ status: "HOLIDAY", holiday: "Republic Day" });
    expect(flat.find((d) => d.date === "2027-01-05")).toMatchObject({ status: "LEAVE", leaveType: "SICK" });
    expect(flat.find((d) => d.date === "2027-01-20")?.leaveType).toBeNull();
    expect(flat.find((d) => d.date === "2027-01-09")?.isManual).toBe(true);
    expect(m.leaves.map((l) => l.id)).toEqual(["l1"]);
  });

  it("earns a comp-off credit for each Sunday worked on an open process", () => {
    // Rohan works the Sundays 10, 17, 24 and 31 (off on the 3rd); his CS is open every day.
    expect(m.compOffCredits).toEqual([
      { date: "2027-01-10", reason: "SUNDAY" },
      { date: "2027-01-17", reason: "SUNDAY" },
      { date: "2027-01-24", reason: "SUNDAY" },
      { date: "2027-01-31", reason: "SUNDAY" },
    ]);
    expect(m.weeks.flat().find((d) => d?.date === "2027-01-10")?.compOff).toBe("SUNDAY");
  });

  it("totals statuses and lists assignments with the sole-resource flag", () => {
    expect(m.totals).toEqual({ WORKING: 28, WEEKLY_OFF: 1, LEAVE: 1, HOLIDAY: 1 });
    expect(m.assignments.map((a) => `${a.brandName} ${a.processName} ${a.role} ${a.soleResource}`)).toEqual([
      "Chai Tales ACC PRIMARY true",
      "Chai Tales CS PRIMARY false",
    ]);
  });
});
