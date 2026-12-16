// Read saved rosters, always re-validating against the current master data.

import type { PrismaClient } from "@/generated/prisma/client";
import { notFound, runPure } from "../errors";
import { loadRosterInput, toPlainEntries } from "../loadRosterInput";
import type { GenerateRosterInput } from "../scheduler/generate";
import type { MonthString, RosterEntry } from "../types";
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

/**
 * The most recent rosters with fresh HARD/SOFT counts. Master data is loaded once per month and
 * each roster is re-validated, so counts reflect today's rules, not those at generation time.
 */
export async function listRostersWithIssueCounts(prisma: PrismaClient, limit = 24) {
  const rosters = await prisma.roster.findMany({ orderBy: [{ month: "desc" }, { version: "desc" }], take: limit });
  const inputs = new Map<MonthString, Promise<GenerateRosterInput>>();
  for (const r of rosters) if (!inputs.has(r.month)) inputs.set(r.month, loadRosterInput(prisma, r.month));

  return Promise.all(
    rosters.map(async (roster) => {
      const [input, entries] = await Promise.all([inputs.get(roster.month)!, loadEntries(prisma, roster.id)]);
      try {
        const issues = validateEntries(input, entries);
        const hard = issues.filter((i) => i.severity === "HARD").length;
        return { ...roster, hard, soft: issues.length - hard, error: null };
      } catch (error) {
        // One unreadable roster must not break the whole list.
        return { ...roster, hard: null, soft: null, error: error instanceof Error ? error.message : String(error) };
      }
    }),
  );
}
export type RosterListItem = Awaited<ReturnType<typeof listRostersWithIssueCounts>>[number];

/** A roster with its entries and FRESH issues (master data may have changed since it was saved). */
export async function getRosterWithIssues(prisma: PrismaClient, rosterId: string) {
  const roster = await prisma.roster.findUnique({ where: { id: rosterId } });
  if (!roster) throw notFound(`Roster ${rosterId} not found`);

  const [entries, input] = await Promise.all([loadEntries(prisma, rosterId), loadRosterInput(prisma, roster.month)]);
  const issues = validateEntries(input, entries);
  return { roster, entries, issues, summary: summarizeRoster(entries, issues), input };
}

async function loadEntries(prisma: PrismaClient, rosterId: string): Promise<RosterEntry[]> {
  const rows = await prisma.rosterEntry.findMany({
    where: { rosterId },
    orderBy: [{ employeeId: "asc" }, { date: "asc" }],
    select: { employeeId: true, date: true, status: true, isManual: true },
  });
  return toPlainEntries(rows);
}

function validateEntries(input: GenerateRosterInput, entries: RosterEntry[]) {
  return runPure(() =>
    validateRoster({
      month: input.month,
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
}
