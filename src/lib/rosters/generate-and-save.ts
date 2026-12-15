// Generate a month's roster and save it as a new DRAFT version.

import type { PrismaClient } from "@/generated/prisma/client";
import { conflict, runPure } from "../errors";
import { loadRosterInput, toDbDate } from "../loadRosterInput";
import { generateRoster } from "../scheduler/generate";
import type { MonthString } from "../types";
import { summarizeRoster } from "../validator/summary";

export async function generateAndSaveRoster(prisma: PrismaClient, month: MonthString) {
  const input = await loadRosterInput(prisma, month);
  const result = runPure(() => generateRoster(input));

  let roster;
  try {
    roster = await prisma.$transaction(
      async (tx) => {
        const latest = await tx.roster.aggregate({ where: { month }, _max: { version: true } });
        const version = (latest._max.version ?? 0) + 1;
        const created = await tx.roster.create({ data: { month, version, status: "DRAFT" } });
        await tx.rosterEntry.createMany({
          data: result.entries.map((e) => ({
            rosterId: created.id,
            employeeId: e.employeeId,
            date: toDbDate(e.date),
            status: e.status,
            isManual: e.isManual,
          })),
        });
        return created;
      },
      { timeout: 30_000 },
    );
  } catch (error) {
    // Two generations for the same month at once can race for the same version number.
    if (isUniqueViolation(error)) {
      throw conflict("VERSION_CONFLICT", `Another roster for ${month} was created at the same time. Please try again.`);
    }
    throw error;
  }

  return {
    rosterId: roster.id,
    month,
    version: roster.version,
    status: roster.status,
    issues: result.issues,
    summary: {
      ...summarizeRoster(result.entries, result.issues),
      repairs: result.repairs.length,
      compOffCredits: result.compOffCredits.length,
    },
    repairs: result.repairs,
    compOffCredits: result.compOffCredits,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}
