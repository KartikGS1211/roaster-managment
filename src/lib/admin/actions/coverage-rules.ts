"use server";

import { formatDisplayDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { toDbDate } from "@/lib/loadRosterInput";
import { processLabel, weekdayPlural } from "@/lib/validator/messages";
import { mutate, run, UserError } from "../mutate";
import { coverageRuleSchema, type CoverageRuleInput } from "../schemas";

const toData = (d: CoverageRuleInput) => ({
  processId: d.processId,
  minStaff: d.minStaff,
  dayOfWeek: d.kind === "WEEKDAY" ? d.dayOfWeek : null,
  date: d.kind === "DATE" ? toDbDate(d.date) : null,
});

const when = (d: CoverageRuleInput) => (d.kind === "WEEKDAY" ? weekdayPlural(d.dayOfWeek) : formatDisplayDate(d.date));

export async function createCoverageRule(input: unknown) {
  return mutate(coverageRuleSchema, input, async (data) => {
    const label = await checkUnique(data, null);
    await prisma.coverageRule.create({ data: toData(data) });
    return `Rule added: ${label} needs ${data.minStaff} on ${when(data)}.`;
  });
}

export async function updateCoverageRule(id: string, input: unknown) {
  return mutate(coverageRuleSchema, input, async (data) => {
    const label = await checkUnique(data, id);
    await prisma.coverageRule.update({ where: { id }, data: toData(data) });
    return `Rule saved: ${label} needs ${data.minStaff} on ${when(data)}.`;
  });
}

export async function deleteCoverageRule(id: string) {
  return run(async () => {
    await prisma.coverageRule.delete({ where: { id } });
    return "Coverage rule deleted.";
  });
}

/** The scheduler refuses two rules for the same process and day, so stop that here. */
async function checkUnique(data: CoverageRuleInput, exceptId: string | null): Promise<string> {
  const process = await prisma.process.findUnique({ where: { id: data.processId }, include: { brand: true } });
  if (!process) throw new UserError("That process no longer exists.");
  const label = processLabel(process.brand.name, process.name);
  const clash = await prisma.coverageRule.findFirst({
    where: {
      processId: data.processId,
      id: exceptId ? { not: exceptId } : undefined,
      ...(data.kind === "WEEKDAY" ? { dayOfWeek: data.dayOfWeek } : { date: toDbDate(data.date) }),
    },
  });
  if (clash) throw new UserError(`${label} already has a rule for ${when(data)}. Edit that rule instead.`);
  return label;
}
