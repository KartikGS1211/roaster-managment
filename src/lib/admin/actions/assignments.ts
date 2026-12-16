"use server";

import { prisma } from "@/lib/db";
import { processLabel } from "@/lib/validator/messages";
import { mutate, run, type Done } from "../mutate";
import { assignmentSchema, type AssignmentInput } from "../schemas";

const duplicate = { duplicate: "This employee is already assigned to that process. Edit the existing assignment instead." };

export async function createAssignment(input: unknown) {
  return mutate(
    assignmentSchema,
    input,
    async (data) => {
      await prisma.assignment.create({ data });
      return describe(data, "added");
    },
    duplicate,
  );
}

export async function updateAssignment(id: string, input: unknown) {
  return mutate(
    assignmentSchema,
    input,
    async (data) => {
      await prisma.assignment.update({ where: { id }, data });
      return describe(data, "saved");
    },
    duplicate,
  );
}

export async function deleteAssignment(id: string) {
  return run(async () => {
    const a = await prisma.assignment.delete({
      where: { id },
      include: { employee: true, process: { include: { brand: true } } },
    });
    return `${a.employee.name} removed from ${processLabel(a.process.brand.name, a.process.name)}.`;
  });
}

/** Success message, plus a warning when the employee is now booked for more than 100% in total. */
async function describe(data: AssignmentInput, verb: string): Promise<Done> {
  const all = await prisma.assignment.findMany({
    where: { employeeId: data.employeeId },
    include: { employee: true, process: { include: { brand: true } } },
    orderBy: { allocationPercent: "desc" },
  });
  const saved = all.find((a) => a.processId === data.processId)!;
  const message = `${saved.employee.name} → ${processLabel(saved.process.brand.name, saved.process.name)} ${verb}.`;

  const total = all.reduce((sum, a) => sum + a.allocationPercent, 0);
  if (total <= 100) return message;
  const parts = all.map((a) => `${processLabel(a.process.brand.name, a.process.name)} ${a.allocationPercent}%`);
  return {
    message,
    warning: `${saved.employee.name} is now allocated ${total}% in total (${parts.join(", ")}). The roster will report DOUBLE_BOOKED on days these processes are open together.`,
  };
}
