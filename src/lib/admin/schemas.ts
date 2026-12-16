// Zod schemas for the admin screens. Shared by the browser (instant field errors) and the
// server actions (which always re-validate: never trust the client).

import { z } from "zod";
import { isValidDateString } from "../dates";
import { ASSIGNMENT_ROLES, CALENDAR_TYPES, LEAVE_STATUSES, LEAVE_TYPES } from "../types";

const text = (label: string, max = 100) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} must be at most ${max} characters`);

const whole = (label: string, min: number, max: number) =>
  z
    .number({ error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be at most ${max}`);

const pick = (label: string) => z.string({ error: `Choose ${label}` }).min(1, `Choose ${label}`);

const date = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .min(1, `${label} is required`)
    .refine(isValidDateString, `${label} must be a valid date`);

/** "" from an empty select or text box becomes null. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.union([z.literal("").transform(() => null), z.null(), schema]);

export const podSchema = z.object({
  name: text("Pod name"),
  leadEmployeeId: optional(z.string()),
});

export const employeeSchema = z.object({
  name: text("Name"),
  podId: pick("a pod"),
  active: z.boolean(),
  weeklyOffsPerWeek: whole("Weekly offs per week", 0, 7),
  maxConsecutiveWorkDays: whole("Max consecutive work days", 1, 31),
  preferredOffDays: z
    .array(z.number().int().min(0).max(6))
    .refine((days) => new Set(days).size === days.length, "Each day can be picked once"),
  preferenceStrength: whole("Preference strength", 1, 5),
});

export const brandSchema = z.object({
  name: text("Brand name"),
  active: z.boolean(),
});

export const processSchema = z.object({
  brandId: pick("a brand"),
  name: text("Process name"),
  calendarType: z.enum(CALENDAR_TYPES, { error: "Choose a calendar type" }),
  minStaffDefault: whole("Minimum staff", 1, 50),
});

export const coverageRuleSchema = z.discriminatedUnion(
  "kind",
  [
    z.object({
      kind: z.literal("WEEKDAY"),
      processId: pick("a process"),
      dayOfWeek: z.string({ error: "Choose a weekday" }).regex(/^[0-6]$/, "Choose a weekday").transform(Number),
      minStaff: whole("Minimum staff", 0, 50),
    }),
    z.object({
      kind: z.literal("DATE"),
      processId: pick("a process"),
      date: date("Date"),
      minStaff: whole("Minimum staff", 0, 50),
    }),
  ],
  { error: "Choose whether the rule is for a weekday or a date" },
);

export const assignmentSchema = z.object({
  employeeId: pick("an employee"),
  processId: pick("a process"),
  role: z.enum(ASSIGNMENT_ROLES, { error: "Choose a role" }),
  allocationPercent: whole("Allocation", 1, 100),
});

export const holidaySchema = z.object({
  date: date("Date"),
  name: text("Holiday name"),
});

export const leaveSchema = z
  .object({
    employeeId: pick("an employee"),
    fromDate: date("From date"),
    toDate: date("To date"),
    type: z.enum(LEAVE_TYPES, { error: "Choose a leave type" }),
    status: z.enum(LEAVE_STATUSES, { error: "Choose a status" }),
    note: optional(z.string().trim().max(500, "Note must be at most 500 characters")),
  })
  .refine((l) => !isValidDateString(l.fromDate) || !isValidDateString(l.toDate) || l.fromDate <= l.toDate, {
    path: ["toDate"],
    message: "To date must be on or after From date",
  });

export const settingsFormSchema = z.object({
  weeklyOffsPerWeek: whole("Weekly offs per week", 0, 7),
  maxConsecutiveWorkDays: whole("Max consecutive work days", 1, 31),
  compOffOnHolidayWork: z.boolean(),
});

export type PodInput = z.output<typeof podSchema>;
export type EmployeeInput = z.output<typeof employeeSchema>;
export type BrandInput = z.output<typeof brandSchema>;
export type ProcessInput = z.output<typeof processSchema>;
export type CoverageRuleInput = z.output<typeof coverageRuleSchema>;
export type AssignmentInput = z.output<typeof assignmentSchema>;
export type HolidayInput = z.output<typeof holidaySchema>;
export type LeaveInput = z.output<typeof leaveSchema>;
export type SettingsInput = z.output<typeof settingsFormSchema>;
