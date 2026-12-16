// Manual cell edits: edit, undo the last edit, reset every edit. Each edit is logged in RosterEdit
// with the state before it, so undo restores it exactly (including whether it was already manual).
// Every call returns the changed cells plus the whole roster's fresh issues.

import type { PrismaClient } from "@/generated/prisma/client";
import { conflict, notFound } from "../errors";
import { fromDbDate, toDbDate } from "../loadRosterInput";
import type { DateString, EntryStatus } from "../types";
import { getRosterWithIssues } from "./queries";

export type EntryEdit = { employeeId: string; date: DateString; status: EntryStatus };

export type LastEdit = { id: string; employeeId: string; date: DateString; fromStatus: EntryStatus; toStatus: EntryStatus };

async function editableRoster(prisma: PrismaClient, rosterId: string) {
  const roster = await prisma.roster.findUnique({ where: { id: rosterId } });
  if (!roster) throw notFound(`Roster ${rosterId} not found`);
  if (roster.status === "PUBLISHED") {
    throw conflict(
      "ROSTER_PUBLISHED",
      `Roster ${roster.month} v${roster.version} is published and cannot be edited. Generate a new version instead.`,
    );
  }
  return roster;
}

/** The newest edit of a roster, or null. */
export async function getLastEdit(prisma: PrismaClient, rosterId: string): Promise<LastEdit | null> {
  const edit = await prisma.rosterEdit.findFirst({
    where: { rosterId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: { entry: { select: { employeeId: true, date: true } } },
  });
  return edit
    ? { id: edit.id, employeeId: edit.entry.employeeId, date: fromDbDate(edit.entry.date), fromStatus: edit.fromStatus, toStatus: edit.toStatus }
    : null;
}

/** Fresh issues and summary, the current state of the cells that changed, and the new last edit. */
async function result(prisma: PrismaClient, rosterId: string, changed: { employeeId: string; date: DateString }[]) {
  const [{ entries, issues, summary }, lastEdit] = await Promise.all([getRosterWithIssues(prisma, rosterId), getLastEdit(prisma, rosterId)]);
  const wanted = new Set(changed.map((c) => `${c.employeeId}|${c.date}`));
  return { changed: entries.filter((e) => wanted.has(`${e.employeeId}|${e.date}`)), issues, summary, lastEdit };
}

/** Manual edit of one cell: marks it isManual, logs the edit, and returns the fresh issues. */
export async function updateRosterEntry(prisma: PrismaClient, rosterId: string, edit: EntryEdit) {
  const roster = await editableRoster(prisma, rosterId);
  const key = { rosterId_employeeId_date: { rosterId, employeeId: edit.employeeId, date: toDbDate(edit.date) } };
  const existing = await prisma.rosterEntry.findUnique({ where: key });
  if (!existing) {
    throw notFound(`Roster ${roster.month} v${roster.version} has no entry for employee ${edit.employeeId} on ${edit.date}`);
  }

  let editId: string | null = null;
  if (existing.status !== edit.status) {
    const [, log] = await prisma.$transaction([
      prisma.rosterEntry.update({ where: { id: existing.id }, data: { status: edit.status, isManual: true } }),
      prisma.rosterEdit.create({
        data: { rosterId, entryId: existing.id, fromStatus: existing.status, fromIsManual: existing.isManual, toStatus: edit.status },
      }),
    ]);
    editId = log.id;
  }

  const res = await result(prisma, rosterId, [edit]);
  return { ...res, entry: res.changed[0], editId };
}

/**
 * Undoes the newest edit, restoring the cell exactly as it was. With expectedEditId (e.g. "Cancel"
 * in the new-issues warning), refuses if a different edit has become the newest meanwhile.
 */
export async function undoLastEdit(prisma: PrismaClient, rosterId: string, expectedEditId?: string) {
  await editableRoster(prisma, rosterId);
  const last = await prisma.rosterEdit.findFirst({ where: { rosterId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
  if (!last) throw conflict("NOTHING_TO_UNDO", "There is no manual edit to undo.");
  if (expectedEditId && last.id !== expectedEditId) {
    throw conflict("EDIT_NOT_LATEST", "Another edit was made after this one, so it can no longer be undone on its own.");
  }

  const [entry] = await prisma.$transaction([
    prisma.rosterEntry.update({ where: { id: last.entryId }, data: { status: last.fromStatus, isManual: last.fromIsManual } }),
    prisma.rosterEdit.delete({ where: { id: last.id } }),
  ]);
  const res = await result(prisma, rosterId, [{ employeeId: entry.employeeId, date: fromDbDate(entry.date) }]);
  return { ...res, undone: { employeeId: entry.employeeId, date: fromDbDate(entry.date), status: last.fromStatus } };
}

/**
 * Puts every edited cell back to its state before its first logged edit and clears the log.
 * Cells marked manual before edits were logged cannot be traced back; they are counted, not touched.
 */
export async function resetManualEdits(prisma: PrismaClient, rosterId: string) {
  await editableRoster(prisma, rosterId);
  const edits = await prisma.rosterEdit.findMany({ where: { rosterId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  const firstByEntry = new Map<string, (typeof edits)[number]>();
  for (const e of edits) if (!firstByEntry.has(e.entryId)) firstByEntry.set(e.entryId, e);

  const restored = await prisma.$transaction([
    ...[...firstByEntry.values()].map((e) =>
      prisma.rosterEntry.update({ where: { id: e.entryId }, data: { status: e.fromStatus, isManual: e.fromIsManual } }),
    ),
    prisma.rosterEdit.deleteMany({ where: { rosterId } }),
  ]);
  const entries = restored.slice(0, firstByEntry.size) as { employeeId: string; date: Date }[];
  const untraceable = await prisma.rosterEntry.count({ where: { rosterId, isManual: true } });

  const res = await result(
    prisma,
    rosterId,
    entries.map((e) => ({ employeeId: e.employeeId, date: fromDbDate(e.date) })),
  );
  return { ...res, resetCount: entries.length, untraceable };
}
