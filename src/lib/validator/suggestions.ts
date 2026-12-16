// PURE: who could cover a coverage gap? Ranks possible backups for one coverage issue and explains
// each in plain English. No database calls, no side effects (AGENTS.md rule 1).

import { formatDisplayDate, getWeekday, getWeeksInMonth, isDateInRange } from "../dates";
import type {
  Assignment,
  Brand,
  DateString,
  Demand,
  Employee,
  EntryStatus,
  Issue,
  IssueType,
  Leave,
  Process,
  RosterEntry,
  SettingsConfig,
  Suggestion,
  TemporaryCover,
} from "../types";
import { processLabel } from "./messages";

export const COVERAGE_ISSUE_TYPES: readonly IssueType[] = ["NO_COVERAGE", "UNDER_STAFFED", "LEAVE_VS_COVERAGE"];

export const NO_BACKUP_MESSAGE = "No backup available. Consider moving the leave date or changing another weekly off.";

export type SuggestBackupsInput = {
  issue: Issue;
  entries: RosterEntry[];
  employees: Employee[];
  assignments: Assignment[];
  demand: Demand;
  settings: SettingsConfig;
  /** For brand checks and names in reasons. */
  processes: Process[];
  brands: Brand[];
  /** Pod names for "Same pod (…)"; ids still match without them. */
  pods?: { id: string; name: string }[];
  leaves?: Leave[];
  holidays?: { date: DateString; name: string }[];
  temporaryCovers?: TemporaryCover[];
};

export type BackupCandidate = { employeeId: string; name: string; score: number; reasons: string[] };
export type BackupSuggestions = { candidates: BackupCandidate[]; message: string | null };

type Ranked = BackupCandidate & { samePod: boolean; isBackup: boolean; sameBrand: boolean; worked: number; run: number };

/**
 * Candidates must: be active and on this roster that day; not be a PRIMARY of this process; not be
 * on leave; not already count for
 * this process; be on WEEKLY_OFF, or WORKING with every one of their own open processes still
 * covered without them; and stay within their max consecutive working days.
 *
 * Ranked by: same pod as the affected employee, BACKUP for this process, already on this brand,
 * fewest WORKING days this month before the date, then the shortest working run it would create.
 */
export function suggestBackups(input: SuggestBackupsInput): BackupSuggestions {
  const { issue } = input;
  if (!COVERAGE_ISSUE_TYPES.includes(issue.type) || !issue.processId || !issue.date) return { candidates: [], message: null };
  const processId = issue.processId;
  const date = issue.date;

  const process = input.processes.find((p) => p.id === processId);
  if (!process) return { candidates: [], message: NO_BACKUP_MESSAGE };
  const brandName = input.brands.find((b) => b.id === process.brandId)?.name ?? "this brand";
  const processName = processLabel(brandName, process.name);
  const processBrand = new Map(input.processes.map((p) => [p.id, p.brandId]));

  const status = new Map<string, EntryStatus>(input.entries.map((e) => [`${e.employeeId}|${e.date}`, e.status]));
  const statusOf = (employeeId: string, d: DateString) => status.get(`${employeeId}|${d}`);
  const dates = monthDates(input.entries, date);
  const dayIndex = dates.indexOf(date);

  const assignmentsOf = group(input.assignments, (a) => a.employeeId);
  const coversOf = (employeeId: string) =>
    (input.temporaryCovers ?? []).filter((c) => c.employeeId === employeeId && c.date === date).map((c) => c.processId);
  const countsFor = (employeeId: string, pid: string) =>
    (assignmentsOf.get(employeeId) ?? []).some((a) => a.processId === pid) || coversOf(employeeId).includes(pid);
  // Working headcount of a process that day, counted the way the validator counts it.
  const workingOn = (pid: string) => input.employees.filter((e) => statusOf(e.id, date) === "WORKING" && countsFor(e.id, pid)).length;
  const required = (pid: string) => input.demand[pid]?.[date] ?? 0;

  // The process's own PRIMARY people: putting one of them back to work is "move their weekly off",
  // not a backup, so they are not offered. The affected employee is the PRIMARY the gap is about.
  const primaries = new Set(input.assignments.filter((a) => a.processId === processId && a.role === "PRIMARY").map((a) => a.employeeId));
  const affectedId = issue.employeeIds.find((id) => primaries.has(id)) ?? issue.employeeIds[0];
  const affected = input.employees.find((e) => e.id === affectedId);
  const podName = (id: string) => input.pods?.find((p) => p.id === id)?.name ?? "the same pod";
  const day = formatDisplayDate(date);
  const holiday = input.holidays?.find((h) => h.date === date);
  const sundayOrHoliday = getWeekday(date) === 0 || !!holiday;

  const ranked: Ranked[] = [];
  for (const e of input.employees) {
    const current = statusOf(e.id, date);
    if (!e.active || current === undefined || primaries.has(e.id)) continue;
    if (current === "LEAVE" || onApprovedLeave(input.leaves, e.id, date)) continue;
    if (current === "WORKING" && countsFor(e.id, processId)) continue; // already counted, still short

    const ownOpen = [...new Set([...(assignmentsOf.get(e.id) ?? []).map((a) => a.processId), ...coversOf(e.id)])].filter(
      (pid) => pid !== processId && required(pid) > 0,
    );
    if (current === "WORKING") {
      // Free only if every process they work that day still meets its minimum without them.
      if (ownOpen.some((pid) => workingOn(pid) - 1 < required(pid))) continue;
    } else if (current !== "WEEKLY_OFF") {
      continue; // HOLIDAY and COMP_OFF days are not offered as cover
    }

    const run = runIfWorking(dates, dayIndex, (d) => statusOf(e.id, d) === "WORKING");
    const limit = e.maxConsecutiveWorkDays ?? input.settings.maxConsecutiveWorkDays;
    if (run > limit) continue;

    const worked = dates.slice(0, dayIndex).filter((d) => statusOf(e.id, d) === "WORKING").length;
    const samePod = !!affected && affected.id !== e.id && e.podId === affected.podId;
    const isBackup = (assignmentsOf.get(e.id) ?? []).some((a) => a.processId === processId && a.role === "BACKUP");
    const sameBrand = (assignmentsOf.get(e.id) ?? []).some((a) => processBrand.get(a.processId) === process.brandId);

    const reasons: string[] = [];
    if (samePod) reasons.push(`Same pod (${podName(e.podId)}).`);
    if (isBackup) reasons.push(`Backup for ${processName}.`);
    else if (sameBrand) reasons.push(`Already works on ${brandName}.`);
    reasons.push(
      current === "WEEKLY_OFF"
        ? `Free on ${day} (weekly off).`
        : `Free on ${day}: ${ownOpen.length ? "their own processes stay covered without them" : "no process of their own is open"}.`,
    );
    reasons.push(`Has worked ${worked} ${worked === 1 ? "day" : "days"} this month so far.`);
    reasons.push(`Would be ${run} ${run === 1 ? "day" : "days"} in a row (limit ${limit}).`);
    if (current === "WEEKLY_OFF") {
      const lost = weeklyOffShortfall(dates, date, e, (d) => statusOf(e.id, d));
      if (lost) reasons.push(lost);
    }
    const alreadyEarns = current === "WORKING" && ownOpen.length > 0;
    if (sundayOrHoliday && input.settings.compOffOnHolidayWork && !alreadyEarns) {
      reasons.push(`Earns a comp-off day for working ${holiday ? `a public holiday (${holiday.name})` : "a Sunday"}.`);
    }

    // The score encodes the ranking order exactly: each criterion outweighs all the ones after it.
    const score = (samePod ? 100_000 : 0) + (isBackup ? 10_000 : 0) + (sameBrand ? 1_000 : 0) + (31 - worked) * 32 + (31 - run);
    ranked.push({ employeeId: e.id, name: e.name, score, reasons, samePod, isBackup, sameBrand, worked, run });
  }

  ranked.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const candidates = ranked.map(({ employeeId, name, score, reasons }) => ({ employeeId, name, score, reasons }));
  return { candidates, message: candidates.length ? null : NO_BACKUP_MESSAGE };
}

/**
 * Fills each coverage issue's `suggestions` with its top backups (ASSIGN_BACKUP), or with the
 * "no backup available" advice when nobody qualifies. Other issues are returned unchanged.
 */
export function withBackupSuggestions(issues: Issue[], context: Omit<SuggestBackupsInput, "issue">, limit = 3): Issue[] {
  return issues.map((issue) => {
    if (!COVERAGE_ISSUE_TYPES.includes(issue.type)) return issue;
    const { candidates, message } = suggestBackups({ ...context, issue });
    const suggestions: Suggestion[] = message
      ? [{ action: issue.type === "LEAVE_VS_COVERAGE" ? "RESCHEDULE_LEAVE" : "MOVE_WEEKLY_OFF", message, processId: issue.processId, date: issue.date }]
      : candidates.slice(0, limit).map((c) => ({
          action: "ASSIGN_BACKUP",
          message: c.reasons.join(" "),
          employeeId: c.employeeId,
          processId: issue.processId,
          date: issue.date,
          score: c.score,
          reasons: c.reasons,
        }));
    return { ...issue, suggestions };
  });
}

/** Length of the WORKING run through dayIndex if that day were worked. */
function runIfWorking(dates: DateString[], dayIndex: number, working: (d: DateString) => boolean): number {
  let run = 1;
  for (let i = dayIndex - 1; i >= 0 && working(dates[i]); i--) run++;
  for (let i = dayIndex + 1; i < dates.length && working(dates[i]); i++) run++;
  return run;
}

/** A warning when working this weekly off leaves a full Mon–Sun week short of weekly offs. */
function weeklyOffShortfall(dates: DateString[], date: DateString, e: Employee, statusOf: (d: DateString) => EntryStatus | undefined) {
  const week = getWeeksInMonth(date.slice(0, 7)).find((w) => w.includes(date));
  if (!week || week.length < 7 || !week.every((d) => dates.includes(d))) return null;
  const offsLeft = week.filter((d) => d !== date && statusOf(d) === "WEEKLY_OFF").length;
  if (offsLeft >= e.weeklyOffsPerWeek) return null;
  return `Warning: this leaves them with ${offsLeft} weekly ${offsLeft === 1 ? "off" : "offs"} in the week ${formatDisplayDate(week[0])} – ${formatDisplayDate(week[6])} (needs ${e.weeklyOffsPerWeek}).`;
}

function onApprovedLeave(leaves: Leave[] | undefined, employeeId: string, date: DateString) {
  return (leaves ?? []).some((l) => l.employeeId === employeeId && l.status === "APPROVED" && isDateInRange(date, l.fromDate, l.toDate));
}

/** The month's dates present in the roster, in order. */
function monthDates(entries: RosterEntry[], date: DateString): DateString[] {
  const month = date.slice(0, 7);
  return [...new Set(entries.map((e) => e.date).filter((d) => d.startsWith(month)))].sort();
}

function group<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) map.set(key(item), [...(map.get(key(item)) ?? []), item]);
  return map;
}
