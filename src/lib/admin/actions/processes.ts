"use server";

import { prisma } from "@/lib/db";
import { processLabel } from "@/lib/validator/messages";
import { count, mutate, run, UserError } from "../mutate";
import { processSchema } from "../schemas";

const duplicate = { duplicate: "This brand already has a process with that name." };

export async function createProcess(input: unknown) {
  return mutate(
    processSchema,
    input,
    async (data) => {
      const p = await prisma.process.create({ data, include: { brand: true } });
      return `Process ${processLabel(p.brand.name, p.name)} added.`;
    },
    duplicate,
  );
}

export async function updateProcess(id: string, input: unknown) {
  return mutate(
    processSchema,
    input,
    async (data) => {
      const p = await prisma.process.update({ where: { id }, data, include: { brand: true } });
      return `Process ${processLabel(p.brand.name, p.name)} saved.`;
    },
    duplicate,
  );
}

export async function deleteProcess(id: string) {
  return run(async () => {
    const p = await prisma.process.findUniqueOrThrow({
      where: { id },
      include: { brand: true, _count: { select: { assignments: true, coverageRules: true } } },
    });
    const blockers: string[] = [];
    if (p._count.assignments) blockers.push(count(p._count.assignments, "assignment"));
    if (p._count.coverageRules) blockers.push(count(p._count.coverageRules, "coverage rule"));
    if (blockers.length > 0) {
      throw new UserError(
        `Can't delete ${processLabel(p.brand.name, p.name)}: it still has ${blockers.join(" and ")}. Remove those first.`,
      );
    }
    await prisma.process.delete({ where: { id } });
    return `Process ${processLabel(p.brand.name, p.name)} deleted.`;
  });
}
