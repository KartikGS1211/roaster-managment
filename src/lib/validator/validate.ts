// PURE: checks a roster against coverage demand and working-time rules.
// Returns every problem as a plain-English Issue; never fixes anything silently (AGENTS.md rule 5).

import { ISSUE_TYPES, type Issue } from "../types";
import { buildContext, type ValidateRosterInput } from "./context";
import { checkCoverage, checkDoubleBooking } from "./coverage";
import { checkConsecutiveDays, checkPreferences, checkWeeklyOffs } from "./people";

export type { ValidateRosterInput } from "./context";

export function validateRoster(input: ValidateRosterInput): Issue[] {
  const ctx = buildContext(input);
  const issues = [
    ...checkCoverage(ctx),
    ...checkDoubleBooking(ctx),
    ...checkConsecutiveDays(ctx),
    ...checkWeeklyOffs(ctx),
    ...checkPreferences(ctx),
  ];
  return issues.sort(compareIssues);
}

/** Stable order: by date, HARD before SOFT, then issue type, then the subject's id. */
function compareIssues(a: Issue, b: Issue): number {
  return (
    (a.date ?? "").localeCompare(b.date ?? "") ||
    (a.severity === b.severity ? 0 : a.severity === "HARD" ? -1 : 1) ||
    ISSUE_TYPES.indexOf(a.type) - ISSUE_TYPES.indexOf(b.type) ||
    a.id.localeCompare(b.id)
  );
}
