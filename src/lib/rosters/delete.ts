// Delete draft rosters. Entries, edit history and temporary covers go with the roster: their
// foreign keys cascade in the database, so one delete removes them all together.

import type { PrismaClient } from "@/generated/prisma/client";
import { conflict, notFound } from "../errors";
import { formatMonth } from "../dates";
import { draftsToPrune } from "./prune";

const label = (r: { month: string; version: number }) => `${formatMonth(r.month)} v${r.version}`;

/** Deletes one DRAFT roster with its entries, edits and covers. Published rosters are refused (409). */
export async function deleteDraft(prisma: PrismaClient, rosterId: string) {
  return prisma.$transaction(async (tx) => {
    const roster = await tx.roster.findUnique({
      where: { id: rosterId },
      include: { _count: { select: { entries: true, edits: true, covers: true } } },
    });
    if (!roster) throw notFound("Roster not found.");
    if (roster.status !== "DRAFT") {
      throw conflict("PUBLISHED_ROSTER", `${label(roster)} is published. Published rosters cannot be deleted.`);
    }
    // status in the filter: a roster published a moment ago is not deleted.
    const { count } = await tx.roster.deleteMany({ where: { id: rosterId, status: "DRAFT" } });
    if (count === 0) throw conflict("PUBLISHED_ROSTER", `${label(roster)} was just published, so it was not deleted.`);
    const { entries, edits, covers } = roster._count;
    return {
      deleted: { id: roster.id, month: roster.month, version: roster.version },
      removed: { entries, edits, covers },
      message: `Deleted draft ${label(roster)} with ${entries} roster entries, ${covers} temporary cover(s) and ${edits} edit(s).`,
    };
  });
}

/** The drafts "Delete all drafts except the latest" would remove: all but the newest draft of each month. */
export async function listPrunableDrafts(prisma: PrismaClient) {
  const rosters = await prisma.roster.findMany({ select: { id: true, month: true, version: true, status: true } });
  return draftsToPrune(rosters).map((r) => ({ ...r, label: label(r) }));
}
export type PrunableDraft = Awaited<ReturnType<typeof listPrunableDrafts>>[number];

/**
 * Deletes the drafts the user confirmed, but only those that are STILL prunable now: a draft that
 * became the newest of its month, or was published, since the dialog opened is kept.
 */
export async function pruneDrafts(prisma: PrismaClient, confirmedIds: string[]) {
  return prisma.$transaction(async (tx) => {
    const rosters = await tx.roster.findMany({ select: { id: true, month: true, version: true, status: true } });
    const confirmed = new Set(confirmedIds);
    const targets = draftsToPrune(rosters).filter((r) => confirmed.has(r.id));
    const { count } = await tx.roster.deleteMany({ where: { id: { in: targets.map((r) => r.id) }, status: "DRAFT" } });
    const skipped = confirmedIds.length - count;
    return {
      deleted: targets.map((r) => ({ id: r.id, month: r.month, version: r.version })),
      skipped,
      message:
        count === 0
          ? "No drafts were deleted: the list changed since you opened it."
          : `Deleted ${count} older draft(s): ${targets.map(label).join(", ")}.` +
            (skipped > 0 ? ` ${skipped} were kept because the list changed.` : ""),
    };
  });
}
