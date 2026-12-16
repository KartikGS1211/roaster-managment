// Zod schemas for API request bodies, params and query strings.

import { z } from "zod";
import { isValidDateString } from "../dates";
import { ENTRY_STATUSES } from "../types";

export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'month must look like "2027-01" (YYYY-MM)');

export const dateSchema = z
  .string()
  .refine(isValidDateString, 'date must be a real calendar date like "2027-01-15" (YYYY-MM-DD)');

export const rosterIdSchema = z.string().min(1).max(64);

export const generateBodySchema = z.strictObject({ month: monthSchema });

export const entryEditBodySchema = z.strictObject({
  employeeId: z.string().min(1),
  date: dateSchema,
  status: z.enum(ENTRY_STATUSES),
});

export const publishBodySchema = z.strictObject({ force: z.boolean().optional() });

export const undoBodySchema = z.strictObject({ editId: z.string().min(1).optional() });

export const listQuerySchema = z.object({ month: monthSchema.optional() });
