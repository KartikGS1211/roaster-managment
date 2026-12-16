"use server";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { count, mutate, run, UserError } from "../mutate";
import { podSchema, type PodInput } from "../schemas";

export async function createPod(input: unknown) {
  return mutate(
    podSchema,
    input,
    async (data) => {
      if (data.leadEmployeeId) throw new UserError("Add employees to the pod first, then choose its lead.");
      await prisma.pod.create({ data: { name: data.name } });
      return `Pod "${data.name}" added.`;
    },
    { duplicate: "A pod with this name already exists." },
  );
}

export async function updatePod(id: string, input: unknown) {
  return mutate(
    podSchema,
    input,
    async (data) => {
      await prisma.$transaction(async (tx) => {
        const pod = await tx.pod.findUniqueOrThrow({ where: { id } });
        await checkLead(tx, id, data);
        await tx.pod.update({ where: { id }, data: { name: data.name, leadEmployeeId: data.leadEmployeeId } });
        // Keep Employee.isPodLead in step with Pod.leadEmployeeId.
        if (pod.leadEmployeeId && pod.leadEmployeeId !== data.leadEmployeeId) {
          const stillLeads = await tx.pod.count({ where: { leadEmployeeId: pod.leadEmployeeId } });
          await tx.employee.update({ where: { id: pod.leadEmployeeId }, data: { isPodLead: stillLeads > 0 } });
        }
        if (data.leadEmployeeId) {
          await tx.employee.update({ where: { id: data.leadEmployeeId }, data: { isPodLead: true } });
        }
      });
      return `Pod "${data.name}" saved.`;
    },
    { duplicate: "A pod with this name already exists." },
  );
}

export async function deletePod(id: string) {
  return run(async () => {
    const pod = await prisma.pod.findUniqueOrThrow({
      where: { id },
      include: { members: { select: { name: true }, orderBy: { name: "asc" } } },
    });
    if (pod.members.length > 0) {
      const names = pod.members.slice(0, 3).map((m) => m.name).join(", ");
      const more = pod.members.length > 3 ? ` and ${pod.members.length - 3} more` : "";
      throw new UserError(
        `Can't delete "${pod.name}": it has ${count(pod.members.length, "employee")} (${names}${more}). Move them to another pod first.`,
      );
    }
    await prisma.pod.delete({ where: { id } });
    return `Pod "${pod.name}" deleted.`;
  });
}

async function checkLead(tx: Prisma.TransactionClient, podId: string, data: PodInput) {
  if (!data.leadEmployeeId) return;
  const lead = await tx.employee.findUnique({ where: { id: data.leadEmployeeId } });
  if (!lead || lead.podId !== podId) throw new UserError("The pod lead must be a member of this pod.");
}
