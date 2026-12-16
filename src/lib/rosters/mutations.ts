// Publish a roster. (Cell edits, undo and reset live in edits.ts.)

import type { PrismaClient } from "@/generated/prisma/client";
import { conflict } from "../errors";
import { getRosterWithIssues } from "./queries";

/**
 * Publishes a roster. Refuses (409) while HARD issues exist unless force is true, so an invalid
 * roster is never published silently. A forced publish says how many HARD issues it overrode.
 */
export async function publishRoster(prisma: PrismaClient, rosterId: string, force: boolean) {
  const { roster, issues, summary } = await getRosterWithIssues(prisma, rosterId);
  const hard = issues.filter((i) => i.severity === "HARD");

  if (hard.length > 0 && !force) {
    const hardByType: Record<string, number> = {};
    for (const i of hard) hardByType[i.type] = (hardByType[i.type] ?? 0) + 1;
    throw conflict(
      "HARD_ISSUES",
      `Roster ${roster.month} v${roster.version} has ${hard.length} HARD issue(s). Fix them, or publish with "force": true.`,
      { hardIssues: hard.length, byType: hardByType, examples: hard.slice(0, 10).map((i) => i.message) },
    );
  }

  const updated =
    roster.status === "PUBLISHED"
      ? roster
      : await prisma.roster.update({ where: { id: rosterId }, data: { status: "PUBLISHED" } });
  return { roster: updated, forced: hard.length > 0, hardIssuesOverridden: hard.length, summary };
}
