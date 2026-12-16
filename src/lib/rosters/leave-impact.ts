// PURE: what adding a leave does to a saved roster: which cells change, and how each brand the
// employee works on is left covered (or not) on the leave days.

import { formatDisplayDate, isDateInRange } from "../dates";
import type {
  Assignment,
  Brand,
  DateString,
  Demand,
  EntryStatus,
  Issue,
  LeaveStatus,
  LeaveType,
  Process,
  RosterEntry,
  TemporaryCover,
} from "../types";
import { joinNames } from "../validator/messages";

export type NewLeave = { employeeId: string; fromDate: DateString; toDate: DateString; type: LeaveType; status: LeaveStatus };

/** The roster status a leave day becomes. */
export const leaveEntryStatus = (type: LeaveType): EntryStatus => (type === "COMP_OFF" ? "COMP_OFF" : "LEAVE");

export type LeaveCellChange = { date: DateString; from: EntryStatus; to: EntryStatus; wasManual: boolean };

/**
 * The employee's cells that an APPROVED leave changes (leave days only, as the generator does:
 * holidays included). Other employees and other days are never touched. Non-approved leave
 * changes nothing.
 */
export function leaveCellChanges(leave: NewLeave, entries: RosterEntry[]): LeaveCellChange[] {
  if (leave.status !== "APPROVED") return [];
  const to = leaveEntryStatus(leave.type);
  return entries
    .filter((e) => e.employeeId === leave.employeeId && isDateInRange(e.date, leave.fromDate, leave.toDate) && e.status !== to)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => ({ date: e.date, from: e.status, to, wasManual: e.isManual }));
}

export type ImpactLine = { text: string; ok: boolean };
export type CoverageGap = { date: DateString; required: number; working: number; isNew: boolean };
/** others: who else counts toward the process on the leave days (assigned or covering). */
export type ProcessImpact = { processId: string; name: string; gaps: CoverageGap[]; others: string[] };
export type BrandImpact = {
  brandId: string;
  brandName: string;
  processes: ProcessImpact[];
  /** Others who still count toward these processes on the leave days (assigned or covering). */
  remaining: string[];
  /** Plain-English evaluation, e.g. "UrbanThread: remaining 2 employees cover ACC and NDR."; ok is false for gaps. */
  lines: ImpactLine[];
};
export type LeaveImpact = { headline: string; newHard: Issue[]; brands: BrandImpact[] };

export type LeaveImpactInput = {
  employeeId: string;
  employeeName: string;
  leave: NewLeave;
  /** The roster after the leave was applied. */
  entries: RosterEntry[];
  assignments: Assignment[];
  processes: Process[];
  brands: Brand[];
  employees: { id: string; name: string }[];
  demand: Demand;
  temporaryCovers?: TemporaryCover[];
  issuesBefore: Issue[];
  issuesAfter: Issue[];
};

/**
 * The impact banner's content: the new HARD issues, and for every brand the employee works on,
 * whether the people left still meet the minimum of each of the brand's processes on every
 * leave day.
 */
export function leaveImpact(input: LeaveImpactInput): LeaveImpact {
  const { leave, employeeName } = input;
  const before = new Set(input.issuesBefore.filter((i) => i.severity === "HARD").map((i) => i.id));
  const newHard = input.issuesAfter.filter((i) => i.severity === "HARD" && !before.has(i.id));

  if (leave.status !== "APPROVED") {
    return {
      headline: `Leave saved for ${employeeName} as requested (not yet approved). The roster only changes for approved leave.`,
      newHard: [],
      brands: [],
    };
  }

  const days = [...new Set(input.entries.map((e) => e.date))].filter((d) => isDateInRange(d, leave.fromDate, leave.toDate)).sort();
  const status = new Map(input.entries.map((e) => [`${e.employeeId}|${e.date}`, e.status]));
  const names = new Map(input.employees.map((e) => [e.id, e.name]));
  const newGap = new Set(newHard.map((i) => `${i.processId}|${i.date}`));

  const own = input.assignments.filter((a) => a.employeeId === input.employeeId);
  const processes = input.processes.filter((p) => own.some((a) => a.processId === p.id));
  const brandIds = [...new Set([...processes.map((p) => p.brandId), ...newHard.flatMap((i) => (i.brandId ? [i.brandId] : []))])];

  const counting = (processId: string, date: DateString) => [
    ...new Set([
      ...input.assignments.filter((a) => a.processId === processId).map((a) => a.employeeId),
      ...(input.temporaryCovers ?? []).filter((c) => c.processId === processId && c.date === date).map((c) => c.employeeId),
    ]),
  ];

  const brands = brandIds
    .map((brandId): BrandImpact => {
      const brandName = input.brands.find((b) => b.id === brandId)?.name ?? "Unknown brand";
      // Every process of the brand, not only the employee's: "remaining 2 employees cover ACC and NDR".
      const inBrand = input.processes.filter((p) => p.brandId === brandId).sort((a, b) => a.name.localeCompare(b.name));
      const remaining = new Set<string>();

      const impacts = inBrand.map((p): ProcessImpact => {
        const gaps: CoverageGap[] = [];
        const othersHere = new Set<string>();
        for (const date of days) {
          const required = input.demand[p.id]?.[date] ?? 0;
          if (required <= 0) continue;
          const others = counting(p.id, date).filter((id) => id !== input.employeeId);
          others.forEach((id) => {
            remaining.add(id);
            othersHere.add(id);
          });
          const working = others.filter((id) => status.get(`${id}|${date}`) === "WORKING").length;
          if (working < required) gaps.push({ date, required, working, isNew: newGap.has(`${p.id}|${date}`) });
        }
        return { processId: p.id, name: p.name, gaps, others: [...othersHere] };
      });

      const remainingNames = [...remaining].map((id) => names.get(id) ?? "Unknown").sort();
      return { brandId, brandName, processes: impacts, remaining: remainingNames, lines: brandLines(brandName, impacts) };
    })
    .sort((a, b) => a.brandName.localeCompare(b.brandName));

  const affectedBrands = new Set(newHard.flatMap((i) => (i.brandId ? [i.brandId] : []))).size;
  const n = newHard.length;
  const headline =
    `Leave added for ${employeeName}. ` +
    (n === 0
      ? "This created no new HARD issues."
      : `This created ${n} new HARD ${n === 1 ? "issue" : "issues"} across ${affectedBrands} ${affectedBrands === 1 ? "brand" : "brands"}.`);
  return { headline, newHard, brands };
}

function brandLines(brand: string, processes: ProcessImpact[]): ImpactLine[] {
  const lines: ImpactLine[] = [];
  const coveredProcesses = processes.filter((p) => p.gaps.length === 0);
  const covered = coveredProcesses.map((p) => p.name);
  // Counted over the processes named in the line only: "remaining 2 employees cover ACC and NDR".
  const remaining = new Set(coveredProcesses.flatMap((p) => p.others)).size;
  if (covered.length > 0) {
    lines.push({
      ok: true,
      text:
        remaining > 0
          ? `${brand}: remaining ${remaining} ${remaining === 1 ? "employee covers" : "employees cover"} ${joinNames(covered)}.`
          : `${brand}: ${joinNames(covered)} ${covered.length === 1 ? "is" : "are"} closed on the leave days.`,
    });
  }
  for (const p of processes) {
    const groups: [string, CoverageGap[]][] = [
      ["now has no coverage on", p.gaps.filter((g) => g.working === 0 && g.isNew)],
      ["still has no coverage on", p.gaps.filter((g) => g.working === 0 && !g.isNew)],
    ];
    for (const [phrase, gaps] of groups) {
      if (gaps.length) lines.push({ ok: false, text: `${brand}: ${p.name} ${phrase} ${joinNames(gaps.map((g) => formatDisplayDate(g.date)))}.` });
    }
    for (const g of p.gaps.filter((x) => x.working > 0)) {
      lines.push({
        ok: false,
        text: `${brand}: ${p.name} needs ${g.required} on ${formatDisplayDate(g.date)} but only ${g.working} ${g.working === 1 ? "is" : "are"} working.`,
      });
    }
  }
  return lines;
}
