// PURE: what the Issues panel needs: plain-English explanations, filtering, the summary line,
// and which grid cells an issue points at ("Show in grid").

import { getWeeksInMonth } from "../dates";
import type { DateString, EntryStatus, Issue, IssueType, MonthString } from "../types";
import { cellKey } from "./grid";

export const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  NO_COVERAGE: "No coverage",
  UNDER_STAFFED: "Under-staffed",
  LEAVE_VS_COVERAGE: "Leave leaves a gap",
  DOUBLE_BOOKED: "Double-booked",
  MAX_CONSECUTIVE_DAYS: "Too many days in a row",
  NO_WEEKLY_OFF: "No weekly off",
  PREFERENCE_VIOLATED: "Preference not met",
};

/** "Why this happened", one line per type. */
export const ISSUE_EXPLANATIONS: Record<IssueType, string> = {
  NO_COVERAGE: "Nobody assigned to this process is working on a day it must be covered.",
  UNDER_STAFFED: "Some people are working, but fewer than the minimum this process needs that day.",
  LEAVE_VS_COVERAGE: "Approved leave takes away the only cover this process had that day.",
  DOUBLE_BOOKED: "This person's allocations on processes open the same day add up to more than 100%.",
  MAX_CONSECUTIVE_DAYS: "This person works more days in a row than their limit allows without a day off.",
  NO_WEEKLY_OFF: "This person gets fewer weekly offs in this week than they are entitled to.",
  PREFERENCE_VIOLATED: "Client coverage came first, so this person works on a day they prefer to have off.",
};

export type IssueFilters = {
  brandId?: string;
  processId?: string;
  employeeId?: string;
  type?: IssueType;
  /** Inclusive 'YYYY-MM-DD' bounds. */
  from?: DateString;
  to?: DateString;
};

export function filterIssues(issues: Issue[], f: IssueFilters): Issue[] {
  return issues.filter(
    (i) =>
      (!f.brandId || i.brandId === f.brandId) &&
      (!f.processId || i.processId === f.processId) &&
      (!f.employeeId || i.employeeIds.includes(f.employeeId)) &&
      (!f.type || i.type === f.type) &&
      (!f.from || (i.date !== undefined && i.date >= f.from)) &&
      (!f.to || (i.date !== undefined && i.date <= f.to)),
  );
}

export function summaryLine(hard: number, soft: number): string {
  if (hard === 0) {
    return soft === 0
      ? "No issues. This roster is ready to publish."
      : `No HARD issues: this roster can be published. ${soft} SOFT issue${soft === 1 ? "" : "s"} to review.`;
  }
  return `${hard} HARD issue${hard === 1 ? "" : "s"} need${hard === 1 ? "s" : ""} attention before publishing.`;
}

export type IssueTarget = {
  /** Cell keys (cellKey(employeeId, date)) to outline. */
  cells: string[];
  /** Whole date columns to mark, when an issue involves nobody on the roster. */
  dates: DateString[];
};

type Lookup = { month: MonthString; dates: DateString[]; status: (employeeId: string, date: DateString) => EntryStatus | null };

/**
 * Which cells an issue is about. Coverage and preference issues: the people on that date.
 * Too many days in a row: the whole working run. No weekly off: that person's whole week.
 * An issue with nobody on the roster (e.g. no one assigned) marks the date column instead.
 */
export function issueTarget(issue: Issue, lookup: Lookup): IssueTarget {
  const date = issue.date;
  if (!date) return { cells: [], dates: [] };
  const people = issue.employeeIds.filter((id) => lookup.status(id, date) !== null);
  if (people.length === 0) return { cells: [], dates: [date] };

  let days: DateString[] = [date];
  if (issue.type === "NO_WEEKLY_OFF") {
    days = getWeeksInMonth(lookup.month).find((w) => w.includes(date)) ?? [date];
  } else if (issue.type === "MAX_CONSECUTIVE_DAYS") {
    days = workingRun(lookup, people[0], date);
  }
  return { cells: people.flatMap((id) => days.map((d) => cellKey(id, d))), dates: [] };
}

/** The unbroken stretch of WORKING days around `date` for one person. */
function workingRun(lookup: Lookup, employeeId: string, date: DateString): DateString[] {
  const i = lookup.dates.indexOf(date);
  if (i < 0) return [date];
  const working = (j: number) => lookup.status(employeeId, lookup.dates[j]) === "WORKING";
  let start = i;
  let end = i;
  while (start > 0 && working(start - 1)) start--;
  while (end < lookup.dates.length - 1 && working(end + 1)) end++;
  return lookup.dates.slice(start, end + 1);
}

/**
 * HARD issues in `after` that were not in `before` (issue ids are stable: type + process or
 * person + date). Used to warn before keeping a manual edit that makes the roster worse.
 */
export function newHardIssues(before: Issue[], after: Issue[]): Issue[] {
  const known = new Set(before.filter((i) => i.severity === "HARD").map((i) => i.id));
  return after.filter((i) => i.severity === "HARD" && !known.has(i.id));
}
