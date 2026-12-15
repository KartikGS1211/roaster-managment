// Loads everything the generator/validator needs for one month and converts Prisma rows into the
// plain types from ./types. This is the only place that maps DB rows; scheduler/validator stay pure.

import { z } from "zod";
import type { PrismaClient } from "@/generated/prisma/client";
import { getDatesInMonth } from "./dates";
import { invalidData, runPure } from "./errors";
import { buildDemand } from "./scheduler/demand";
import type { GenerateRosterInput } from "./scheduler/generate";
import type { DateString, MonthString, RosterEntry, SettingsConfig, Weekday } from "./types";

/** @db.Date values come back as UTC midnight; this keeps them as plain 'YYYY-MM-DD'. */
export const fromDbDate = (d: Date): DateString => d.toISOString().slice(0, 10);
export const toDbDate = (d: DateString): Date => new Date(`${d}T00:00:00.000Z`);

/**
 * Master data for a month: active employees (with their assignments and leaves), active brands
 * and their processes, coverage rules, holidays, settings, and the demand built from them.
 */
export async function loadRosterInput(prisma: PrismaClient, month: MonthString): Promise<GenerateRosterInput> {
  const dates = getDatesInMonth(month);
  const [first, last] = [toDbDate(dates[0]), toDbDate(dates[dates.length - 1])];
  const activeBrand = { brand: { active: true } };

  const [employees, brands, processes, coverageRules, assignments, holidays, leaves, settingRows] = await Promise.all([
    prisma.employee.findMany({ where: { active: true }, orderBy: { id: "asc" } }),
    prisma.brand.findMany({ where: { active: true }, orderBy: { id: "asc" } }),
    prisma.process.findMany({ where: activeBrand, orderBy: { id: "asc" } }),
    prisma.coverageRule.findMany({ where: { process: activeBrand } }),
    prisma.assignment.findMany({ where: { process: activeBrand, employee: { active: true } } }),
    prisma.holiday.findMany({ where: { date: { gte: first, lte: last } } }),
    prisma.leave.findMany({ where: { fromDate: { lte: last }, toDate: { gte: first }, employee: { active: true } } }),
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
    brands: brands.map(({ id, name, active }) => ({ id, name, active })),
    demand: runPure(() =>
      buildDemand({ processes: plainProcesses, coverageRules: plainRules, holidays: plainHolidays, month }),
    ),
    holidays: plainHolidays,
    leaves: leaves.map((l) => ({ ...l, fromDate: fromDbDate(l.fromDate), toDate: fromDbDate(l.toDate) })),
    settings: parseSettings(settingRows),
  };
}

/** Converts saved RosterEntry rows to plain entries. */
export function toPlainEntries(
  rows: { employeeId: string; date: Date; status: RosterEntry["status"]; isManual: boolean }[],
): RosterEntry[] {
  return rows.map((r) => ({ employeeId: r.employeeId, date: fromDbDate(r.date), status: r.status, isManual: r.isManual }));
}

const settingsSchema = z.object({
  weeklyOffsPerWeek: z.number().int().min(0).max(7),
  maxConsecutiveWorkDays: z.number().int().min(1),
  compOffOnHolidayWork: z.boolean(),
});

/** Builds SettingsConfig from Setting rows. Missing or malformed values are an error, not a silent default. */
export function parseSettings(rows: { key: string; value: unknown }[]): SettingsConfig {
  const parsed = settingsSchema.safeParse(Object.fromEntries(rows.map((r) => [r.key, r.value])));
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw invalidData(`Settings are incomplete or invalid (${problems}). Fix the Setting rows or run "npm run db:seed".`);
  }
  return parsed.data;
}

function toWeekday(n: number, where: string): Weekday {
  if (!Number.isInteger(n) || n < 0 || n > 6) throw invalidData(`Invalid weekday ${n} on ${where}; expected 0-6`);
  return n as Weekday;
}
