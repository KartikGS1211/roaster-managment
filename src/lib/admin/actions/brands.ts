"use server";

import { prisma } from "@/lib/db";
import { count, mutate, run, UserError } from "../mutate";
import { brandSchema } from "../schemas";

const duplicate = { duplicate: "A brand with this name already exists." };

export async function createBrand(input: unknown) {
  return mutate(
    brandSchema,
    input,
    async (data) => {
      await prisma.brand.create({ data });
      return `Brand "${data.name}" added.`;
    },
    duplicate,
  );
}

export async function updateBrand(id: string, input: unknown) {
  return mutate(
    brandSchema,
    input,
    async (data) => {
      await prisma.brand.update({ where: { id }, data });
      return `Brand "${data.name}" saved.`;
    },
    duplicate,
  );
}

export async function deleteBrand(id: string) {
  return run(async () => {
    const brand = await prisma.brand.findUniqueOrThrow({
      where: { id },
      include: { processes: { select: { name: true }, orderBy: { name: "asc" } } },
    });
    if (brand.processes.length > 0) {
      throw new UserError(
        `Can't delete "${brand.name}": it has ${count(brand.processes.length, "process", "processes")} (${brand.processes.map((p) => p.name).join(", ")}). Delete those processes first, or mark the brand inactive.`,
      );
    }
    await prisma.brand.delete({ where: { id } });
    return `Brand "${brand.name}" deleted.`;
  });
}
