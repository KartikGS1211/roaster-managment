// PURE: re-run the generator for some weeks of a saved roster, keeping everything else exactly.
// Cells outside those weeks and every manual cell inside them are passed in as locked entries,
// so the generator can only change the non-manual cells of the chosen weeks. A result is only
// accepted when it leaves FEWER HARD issues; otherwise nothing changes (it never makes things
// worse, and never reshuffles a week for no gain).

import { getWeeksInMonth, isDateInRange } from "../dates";
import type { DateString, Issue, MonthString, RosterEntry } from "../types";
import { validateRoster } from "../validator/validate";
import { generateRoster, type GenerateRosterInput } from "./generate";

/** The Monday–Sunday weeks of the month (clipped to the month) that overlap from..to. */
export function weeksTouching(month: MonthString, from: DateString, to: DateString): DateString[][] {
  return getWeeksInMonth(month).filter((week) => week.some((d) => isDateInRange(d, from, to)));
}

export type RegenerateResult = {
  /** Cells whose status changes (all non-manual, all inside the chosen dates). Empty when refused. */
  changes: { employeeId: string; date: DateString; from: RosterEntry["status"]; to: RosterEntry["status"] }[];
  /** The roster after the changes (the current roster when refused). */
  entries: RosterEntry[];
  hardBefore: number;
  hardAfter: number;
  /**
   * Set when the result was refused because it would not lower the number of HARD issues;
   * nothing changes then. hardAfter is what the generator's arrangement would have had.
   */
  refused: { hardAfter: number; newHard: Issue[] } | null;
};

export function regenerateDates(input: GenerateRosterInput, current: RosterEntry[], dates: ReadonlySet<DateString>): RegenerateResult {
  const active = new Set(input.employees.filter((e) => e.active).map((e) => e.id));
  // Inactive employees' cells are not the generator's business: they are left as they are.
  const locked = current.filter((e) => active.has(e.employeeId) && (!dates.has(e.date) || e.isManual));
  const generated = generateRoster({ ...input, lockedEntries: locked }); // any lockedEntries passed in are replaced

  const now = new Map(current.map((e) => [`${e.employeeId}|${e.date}`, e]));
  const changes: RegenerateResult["changes"] = [];
  const entries = current.map((e) => ({ ...e }));
  const byKey = new Map(entries.map((e) => [`${e.employeeId}|${e.date}`, e]));

  for (const g of generated.entries) {
    if (!dates.has(g.date)) continue;
    const before = now.get(`${g.employeeId}|${g.date}`);
    if (!before || before.isManual || before.status === g.status) continue;
    changes.push({ employeeId: g.employeeId, date: g.date, from: before.status, to: g.status });
    byKey.get(`${g.employeeId}|${g.date}`)!.status = g.status;
  }

  // The generator only sees the chosen weeks as free, so it can make things worse at their edges
  // (e.g. a run of working days into a locked week). Accept only a real improvement. Issue ids are
  // not compared: moving a sole employee's weekly off moves their gap to another day, which is a
  // "new" id but not a worse roster.
  const hard = (rows: RosterEntry[]) => validateRoster({ ...input, entries: rows }).filter((i) => i.severity === "HARD");
  const before = hard(current);
  const after = hard(entries);
  const known = new Set(before.map((i) => i.id));
  const newHard = after.filter((i) => !known.has(i.id));
  if (changes.length > 0 && after.length >= before.length) {
    return { changes: [], entries: current, hardBefore: before.length, hardAfter: before.length, refused: { hardAfter: after.length, newHard } };
  }
  return { changes, entries, hardBefore: before.length, hardAfter: after.length, refused: null };
}
