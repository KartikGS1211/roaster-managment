// The generator's working grid: one cell per employee per date.
// Created and mutated only inside generateRoster, so the public function stays pure.

import type { DateString, EntryStatus, RosterEntry } from "../types";

/** Statuses that mean "not working that day". */
export const OFF_STATUSES: ReadonlySet<EntryStatus> = new Set<EntryStatus>(["WEEKLY_OFF", "HOLIDAY", "LEAVE", "COMP_OFF"]);

type Cell = {
  /** null = not decided yet; becomes WORKING in step 6. */
  status: EntryStatus | null;
  /** Locked cells (approved leave, manual edits) are never changed by the generator. */
  locked: boolean;
  /** True for cells that came from a manual edit (lockedEntries). */
  manual: boolean;
};

export class RosterPlan {
  private readonly dateIndex: Map<DateString, number>;

  constructor(
    readonly employeeIds: readonly string[],
    readonly dates: readonly DateString[],
    private readonly cells: Map<string, Cell[]> = new Map(
      employeeIds.map((id) => [id, dates.map(() => ({ status: null, locked: false, manual: false }))]),
    ),
  ) {
    this.dateIndex = new Map(dates.map((d, i) => [d, i]));
  }

  indexOf(date: DateString): number {
    const i = this.dateIndex.get(date);
    if (i === undefined) throw new Error(`Date ${date} is not in this roster's month`);
    return i;
  }

  hasEmployee(employeeId: string): boolean {
    return this.cells.has(employeeId);
  }

  status(employeeId: string, i: number): EntryStatus | null {
    return this.row(employeeId)[i].status;
  }

  isLocked(employeeId: string, i: number): boolean {
    return this.row(employeeId)[i].locked;
  }

  isOff(employeeId: string, i: number): boolean {
    const s = this.status(employeeId, i);
    return s !== null && OFF_STATUSES.has(s);
  }

  /** Available = could work that day (undecided or WORKING). */
  isAvailable(employeeId: string, i: number): boolean {
    return !this.isOff(employeeId, i);
  }

  set(employeeId: string, i: number, status: EntryStatus | null, opts: { lock?: boolean; manual?: boolean } = {}) {
    const cell = this.row(employeeId)[i];
    if (cell.locked) throw new Error(`Cannot change locked cell for ${employeeId} on ${this.dates[i]}`);
    cell.status = status;
    cell.locked = opts.lock ?? false;
    cell.manual = opts.manual ?? false;
  }

  clone(): RosterPlan {
    const copy = new Map([...this.cells].map(([id, row]) => [id, row.map((c) => ({ ...c }))]));
    return new RosterPlan(this.employeeIds, this.dates, copy);
  }

  /** Final entries, ordered by employee then date. Undecided cells are WORKING. */
  toEntries(): RosterEntry[] {
    return this.employeeIds.flatMap((employeeId) =>
      this.row(employeeId).map((cell, i) => ({
        employeeId,
        date: this.dates[i],
        status: cell.status ?? "WORKING",
        isManual: cell.manual,
      })),
    );
  }

  private row(employeeId: string): Cell[] {
    const row = this.cells.get(employeeId);
    if (!row) throw new Error(`Employee ${employeeId} is not in this roster`);
    return row;
  }
}
