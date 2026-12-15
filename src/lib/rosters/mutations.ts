// Edit a roster cell and publish a roster.

import type { PrismaClient } from "@/generated/prisma/client";
import { conflict, notFound } from "../errors";
import { toDbDate } from "../loadRosterInput";
import type { DateString, EntryStatus } from "../types";
import { getRosterWithIssues } from "./queries";

export type EntryEdit = { employeeId: string; date: DateString; status: EntryStatus };

/** Manual edit of one cell: marks it isManual and returns the whole roster's fresh issues. */
export async function updateRosterEntry(prisma: PrismaClient, rosterId: string, edit: EntryEdit) {
  const roster = await prisma.roster.findUnique({ where: { id: rosterId } });
  if (!roster) throw notFound(`Roster ${rosterId} not found`);
  if (roster.status === "PUBLISHED") {
    throw conflict(
      "ROSTER_PUBLISHED",
      `Roster ${roster.month} v${roster.version} is published and cannot be edited. Generate a new version instead.`,
    );
  }

  const key = { rosterId_employeeId_date: { rosterId, employeeId: edit.employeeId, date: toDbDate(edit.date) } };
  const existing = await prisma.rosterEntry.findUnique({ where: key });
  if (!existing) {
    throw notFound(`Roster ${roster.month} v${roster.version} has no entry for employee ${edit.employeeId} on ${edit.date}`);
  }
  await prisma.rosterEntry.update({ where: key, data: { status: edit.status, isManual: true } });

  const { entries, issues, summary } = await getRosterWithIssues(prisma, rosterId);
  const entry = entries.find((e) => e.employeeId === edit.employeeId && e.date === edit.date);
  return { entry, issues, summary };
}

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
