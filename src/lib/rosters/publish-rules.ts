// When a roster may be published. Pure: issues and the manager's note in, a decision out.

import type { Issue } from "../types";

export type PublishDecision =
  | { ok: true; note: string | null; hardIssues: number }
  | { ok: false; code: "NOTE_REQUIRED"; hardIssues: number; message: string };

/**
 * A roster with no HARD issues may be published (a note is optional). With HARD issues it may
 * only be published "with known issues", and then a note explaining why is required, so an
 * invalid roster is never published silently.
 */
export function checkPublish(issues: Issue[], note: string | null | undefined): PublishDecision {
  const hardIssues = issues.filter((i) => i.severity === "HARD").length;
  const trimmed = note?.trim() || null;
  if (hardIssues > 0 && !trimmed) {
    return {
      ok: false,
      code: "NOTE_REQUIRED",
      hardIssues,
      message: `This roster has ${hardIssues} HARD issue(s). Fix them, or publish with known issues and add a note saying why.`,
    };
  }
  return { ok: true, note: trimmed, hardIssues };
}
