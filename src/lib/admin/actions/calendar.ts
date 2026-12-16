"use server";

// Holidays and leaves.

import { formatDisplayDate } from "@/lib/dates";
import { prisma } from "@/lib/db";
import { toDbDate } from "@/lib/loadRosterInput";
import { mutate, run } from "../mutate";
import { holidaySchema, leaveSchema, type LeaveInput } from "../schemas";

const duplicateHoliday = { duplicate: "There is already a holiday on that date." };

export async function createHoliday(input: unknown) {
  return mutate(
    holidaySchema,
    input,
    async (data) => {
      await prisma.holiday.create({ data: { name: data.name, date: toDbDate(data.date) } });
      return `Holiday "${data.name}" added on ${formatDisplayDate(data.date)}.`;
    },
    duplicateHoliday,
  );
}

export async function updateHoliday(id: string, input: unknown) {
  return mutate(
    holidaySchema,
    input,
    async (data) => {
      await prisma.holiday.update({ where: { id }, data: { name: data.name, date: toDbDate(data.date) } });
      return `Holiday "${data.name}" saved.`;
    },
    duplicateHoliday,
  );
}

export async function deleteHoliday(id: string) {
  return run(async () => {
    const h = await prisma.holiday.delete({ where: { id } });
    return `Holiday "${h.name}" deleted.`;
  });
}

const leaveData = (d: LeaveInput) => ({
  employeeId: d.employeeId,
  fromDate: toDbDate(d.fromDate),
  toDate: toDbDate(d.toDate),
  type: d.type,
  status: d.status,
  note: d.note,
});

export async function createLeave(input: unknown) {
  return mutate(leaveSchema, input, async (data) => {
    const l = await prisma.leave.create({ data: leaveData(data), include: { employee: true } });
    return `Leave added for ${l.employee.name} (${formatDisplayDate(data.fromDate)} – ${formatDisplayDate(data.toDate)}).`;
  });
}

export async function updateLeave(id: string, input: unknown) {
  return mutate(leaveSchema, input, async (data) => {
    const l = await prisma.leave.update({ where: { id }, data: leaveData(data), include: { employee: true } });
    return `Leave saved for ${l.employee.name}.`;
  });
}

export async function deleteLeave(id: string) {
  return run(async () => {
    const l = await prisma.leave.delete({ where: { id }, include: { employee: true } });
    return `Leave for ${l.employee.name} deleted.`;
  });
}
