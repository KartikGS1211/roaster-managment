// Loads one saved roster and shapes it for the Company Roster grid.

import type { PrismaClient } from "@/generated/prisma/client";
import { buildRosterGrid } from "./grid";
import { getRosterWithIssues } from "./queries";

export async function loadRosterGrid(prisma: PrismaClient, rosterId: string) {
  const { roster, entries, issues, summary, input } = await getRosterWithIssues(prisma, rosterId);
  const employeeIds = [...new Set(entries.map((e) => e.employeeId))];

  // Everyone in the saved roster (even if since made inactive), with their pod and assignments.
  const [employees, pods, assignments] = await Promise.all([
    prisma.employee.findMany({ where: { id: { in: employeeIds } }, select: { id: true, name: true, podId: true } }),
    prisma.pod.findMany({ select: { id: true, name: true, leadEmployeeId: true } }),
    prisma.assignment.findMany({
      where: { employeeId: { in: employeeIds } },
      select: { employeeId: true, process: { select: { name: true, brand: { select: { name: true } } } } },
    }),
  ]);

  const grid = buildRosterGrid({
    month: roster.month,
    entries,
    issues,
    employees,
    pods,
    assignments: assignments.map((a) => ({ employeeId: a.employeeId, brandName: a.process.brand.name, processName: a.process.name })),
    holidays: input.holidays,
  });

  return {
    roster: { id: roster.id, month: roster.month, version: roster.version, status: roster.status, createdAt: roster.createdAt.toISOString() },
    grid,
    counts: { hard: summary.issues.hard, soft: summary.issues.soft },
  };
}
export type RosterGridView = Awaited<ReturnType<typeof loadRosterGrid>>;
