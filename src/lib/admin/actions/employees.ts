"use server";

import { prisma } from "@/lib/db";
import { count, mutate, run, UserError } from "../mutate";
import { employeeSchema, type EmployeeInput } from "../schemas";

const toData = (d: EmployeeInput) => ({
  name: d.name,
  podId: d.podId,
  active: d.active,
  weeklyOffsPerWeek: d.weeklyOffsPerWeek,
  maxConsecutiveWorkDays: d.maxConsecutiveWorkDays,
  preferredOffDays: [...d.preferredOffDays].sort(),
  preferenceStrength: d.preferenceStrength,
});

export async function createEmployee(input: unknown) {
  return mutate(employeeSchema, input, async (data) => {
    await prisma.employee.create({ data: toData(data) });
    return `${data.name} added.`;
  });
}

export async function updateEmployee(id: string, input: unknown) {
  return mutate(employeeSchema, input, async (data) => {
    const current = await prisma.employee.findUniqueOrThrow({
      where: { id },
      include: { ledPods: { select: { name: true } } },
    });
    if (data.podId !== current.podId && current.ledPods.length > 0) {
      throw new UserError(
        `${current.name} leads ${current.ledPods.map((p) => p.name).join(", ")}. Choose a new lead there before moving them to another pod.`,
      );
    }
    await prisma.employee.update({ where: { id }, data: toData(data) });
    return `${data.name} saved.`;
  });
}

export async function deleteEmployee(id: string) {
  return run(async () => {
    const e = await prisma.employee.findUniqueOrThrow({
      where: { id },
      include: { ledPods: { select: { name: true } }, _count: { select: { assignments: true, leaves: true } } },
    });
    const rosters = await prisma.roster.count({ where: { entries: { some: { employeeId: id } } } });

    const blockers: string[] = [];
    if (e._count.assignments) blockers.push(count(e._count.assignments, "assignment"));
    if (e._count.leaves) blockers.push(count(e._count.leaves, "leave"));
    if (e.ledPods.length) blockers.push(`is the lead of ${e.ledPods.map((p) => p.name).join(", ")}`);
    if (rosters) blockers.push(`appears in ${count(rosters, "saved roster")}`);

    if (blockers.length > 0) {
      const fix = rosters
        ? "Saved rosters keep their history, so mark this employee inactive instead."
        : "Remove those first, or mark the employee inactive.";
      throw new UserError(`Can't delete ${e.name}: ${blockers.join(", ")}. ${fix}`);
    }
    await prisma.employee.delete({ where: { id } });
    return `${e.name} deleted.`;
  });
}
