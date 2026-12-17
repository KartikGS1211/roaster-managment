// Publish a roster, or reopen it as a draft. (Cell edits, undo and reset live in edits.ts.)

import type { PrismaClient } from "@/generated/prisma/client";
import { formatMonth } from "../dates";
import { conflict, notFound } from "../errors";
import { checkPublish } from "./publish-rules";
import { getRosterWithIssues } from "./queries";

/**
 * Publishes a roster. While HARD issues exist it is refused (409 NOTE_REQUIRED, listing them)
 * unless a note explains why it is being published with known issues. A published roster is
 * read-only: every edit function refuses it until it is reopened as a draft.
 */
export async function publishRoster(prisma: PrismaClient, rosterId: string, note?: string | null) {
  const { roster, issues, summary } = await getRosterWithIssues(prisma, rosterId);
  if (roster.status === "PUBLISHED") {
    throw conflict("ALREADY_PUBLISHED", `${formatMonth(roster.month)} v${roster.version} is already published.`);
  }

  const decision = checkPublish(issues, note);
  if (!decision.ok) {
    const hard = issues.filter((i) => i.severity === "HARD");
    throw conflict(decision.code, decision.message, {
      hardIssues: hard.length,
      issues: hard.map((i) => ({ id: i.id, type: i.type, date: i.date ?? null, message: i.message })),
    });
  }

  // status in the filter: two publishes at once cannot both succeed.
  const { count } = await prisma.roster.updateMany({
    where: { id: rosterId, status: "DRAFT" },
    data: { status: "PUBLISHED", publishedAt: new Date(), publishNote: decision.note, publishedHardIssues: decision.hardIssues },
  });
  if (count === 0) throw conflict("ALREADY_PUBLISHED", `${formatMonth(roster.month)} v${roster.version} is already published.`);

  const updated = await prisma.roster.findUniqueOrThrow({ where: { id: rosterId } });
  const label = `${formatMonth(roster.month)} v${roster.version}`;
  return {
    roster: updated,
    withKnownIssues: decision.hardIssues > 0,
    summary,
    message:
      decision.hardIssues > 0
        ? `Published ${label} with ${decision.hardIssues} known HARD issue(s). It is read-only now.`
        : `Published ${label}. It is read-only now.`,
  };
}

/** Makes a published roster an editable draft again. The publish note is cleared with it. */
export async function reopenRoster(prisma: PrismaClient, rosterId: string) {
  const roster = await prisma.roster.findUnique({ where: { id: rosterId } });
  if (!roster) throw notFound(`Roster ${rosterId} not found`);
  if (roster.status === "DRAFT") throw conflict("ALREADY_DRAFT", `${formatMonth(roster.month)} v${roster.version} is already a draft.`);
  const updated = await prisma.roster.update({
    where: { id: rosterId },
    data: { status: "DRAFT", publishedAt: null, publishNote: null, publishedHardIssues: null },
  });
  return { roster: updated, message: `Reopened ${formatMonth(roster.month)} v${roster.version} as a draft. You can edit it again.` };
}
