// Read saved rosters, always re-validating against the current master data.

import type { PrismaClient } from "@/generated/prisma/client";
import { notFound, runPure } from "../errors";
import { loadRosterInput, toPlainEntries } from "../loadRosterInput";
import type { MonthString } from "../types";
import { summarizeRoster } from "../validator/summary";
import { validateRoster } from "../validator/validate";

export async function listRosters(prisma: PrismaClient, month?: MonthString) {
  const rosters = await prisma.roster.findMany({
    where: month ? { month } : undefined,
    orderBy: [{ month: "desc" }, { version: "desc" }],
    include: { _count: { select: { entries: true } } },
  });
  return rosters.map(({ _count, ...r }) => ({ ...r, entryCount: _count.entries }));
}

/** A roster with its entries and FRESH issues (master data may have changed since it was saved). */
export async function getRosterWithIssues(prisma: PrismaClient, rosterId: string) {
  const roster = await prisma.roster.findUnique({ where: { id: rosterId } });
  if (!roster) throw notFound(`Roster ${rosterId} not found`);

  const rows = await prisma.rosterEntry.findMany({
    where: { rosterId },
    orderBy: [{ employeeId: "asc" }, { date: "asc" }],
    select: { employeeId: true, date: true, status: true, isManual: true },
  });
  const entries = toPlainEntries(rows);
  const input = await loadRosterInput(prisma, roster.month);
  const issues = runPure(() =>
    validateRoster({
      month: roster.month,
      employees: input.employees,
      assignments: input.assignments,
      processes: input.processes,
      brands: input.brands,
      demand: input.demand,
      entries,
      leaves: input.leaves,
      settings: input.settings,
    }),
  );

  return { roster, entries, issues, summary: summarizeRoster(entries, issues) };
}
