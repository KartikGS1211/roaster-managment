// Loads everything the generator needs for one month and maps DB rows to plain types.
// This is the only layer that talks to the database; the scheduler/validator stay pure.

import { z } from "zod";
import type { PrismaClient } from "@/generated/prisma/client";
import { getDatesInMonth } from "../dates";
import { buildDemand } from "../scheduler/demand";
import type { GenerateRosterInput } from "../scheduler/generate";
import type { DateString, MonthString, SettingsConfig, Weekday } from "../types";

/** @db.Date values come back as UTC midnight; this keeps them as plain 'YYYY-MM-DD'. */
export const fromDbDate = (d: Date): DateString => d.toISOString().slice(0, 10);
export const toDbDate = (d: DateString): Date => new Date(`${d}T00:00:00.000Z`);

const settingsSchema = z.object({
  weeklyOffsPerWeek: z.number().int().min(0).max(7),
  maxConsecutiveWorkDays: z.number().int().min(1),
  compOffOnHolidayWork: z.boolean(),
});

export async function loadRosterInputs(prisma: PrismaClient, month: MonthString): Promise<GenerateRosterInput> {
  const dates = getDatesInMonth(month);
  const [first, last] = [toDbDate(dates[0]), toDbDate(dates[dates.length - 1])];

  const [employees, brands, processes, coverageRules, assignments, holidays, leaves, settingRows] = await Promise.all([
    prisma.employee.findMany({ orderBy: { id: "asc" } }),
    prisma.brand.findMany({ where: { active: true }, orderBy: { id: "asc" } }),
    prisma.process.findMany({ where: { brand: { active: true } }, orderBy: { id: "asc" } }),
    prisma.coverageRule.findMany({ where: { process: { brand: { active: true } } } }),
    prisma.assignment.findMany({ where: { process: { brand: { active: true } } } }),
    prisma.holiday.findMany({ where: { date: { gte: first, lte: last } } }),
    prisma.leave.findMany({ where: { fromDate: { lte: last }, toDate: { gte: first } } }),
    prisma.setting.findMany(),
  ]);

  const plainHolidays = holidays.map((h) => ({ id: h.id, date: fromDbDate(h.date), name: h.name }));
  const plainProcesses = processes.map(({ id, brandId, name, calendarType, minStaffDefault }) => ({
    id,
    brandId,
    name,
    calendarType,
    minStaffDefault,
  }));
  const plainRules = coverageRules.map((r) => ({
    id: r.id,
    processId: r.processId,
    dayOfWeek: r.dayOfWeek === null ? null : toWeekday(r.dayOfWeek, `coverage rule ${r.id}`),
    date: r.date ? fromDbDate(r.date) : null,
    minStaff: r.minStaff,
  }));

  return {
    month,
    employees: employees.map((e) => ({
      ...e,
      preferredOffDays: e.preferredOffDays.map((d) => toWeekday(d, `employee ${e.name}`)),
    })),
    assignments,
    processes: plainProcesses,
    brands,
    demand: buildDemand({ processes: plainProcesses, coverageRules: plainRules, holidays: plainHolidays, month }),
    holidays: plainHolidays,
    leaves: leaves.map((l) => ({ ...l, fromDate: fromDbDate(l.fromDate), toDate: fromDbDate(l.toDate) })),
    settings: parseSettings(settingRows),
  };
}

/** Builds SettingsConfig from Setting rows. Missing or malformed values are an error, not a silent default. */
export function parseSettings(rows: { key: string; value: unknown }[]): SettingsConfig {
  const raw = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Settings table is incomplete or invalid (${problems}). Run "npm run db:seed" or fix the Setting rows.`);
  }
  return parsed.data;
}

function toWeekday(n: number, where: string): Weekday {
  if (!Number.isInteger(n) || n < 0 || n > 6) throw new Error(`Invalid weekday ${n} on ${where}; expected 0-6`);
  return n as Weekday;
}
