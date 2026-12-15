// PURE: small helpers for plain-English issue messages and stable issue ids.

import type { Issue } from "../types";

const WEEKDAY_PLURAL = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];

/** "Glow Ritual (CS)" */
export function processLabel(brandName: string, processName: string): string {
  return `${brandName} (${processName})`;
}

/** "A", "A and B", "A, B and C" */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** "1 person" / "2 people" */
export function people(n: number): string {
  return n === 1 ? "1 person" : `${n} people`;
}

export function isAre(n: number): "is" | "are" {
  return n === 1 ? "is" : "are";
}

export function weekdayPlural(weekday: number): string {
  return WEEKDAY_PLURAL[weekday];
}

/**
 * Builds an issue with a stable id: same input → same id (useful for UI keys and dismissals).
 * Process issues are keyed by process + date; person issues by employee + date.
 */
export function makeIssue(fields: Omit<Issue, "id" | "suggestions">): Issue {
  const subject = fields.processId ?? fields.employeeIds.join("+");
  const id = [fields.type, subject, fields.date ?? ""].join("|");
  return { id, ...fields, suggestions: [] };
}
