// Guards against drift: the plain unions in src/lib/types.ts must match the Prisma schema enums.
import { describe, expect, it } from "vitest";
import * as db from "@/generated/prisma/enums";
import { ASSIGNMENT_ROLES, CALENDAR_TYPES, ENTRY_STATUSES, LEAVE_STATUSES, LEAVE_TYPES } from "@/lib/types";

describe("types.ts enums match prisma/schema.prisma", () => {
  it.each([
    ["CalendarType", CALENDAR_TYPES, db.CalendarType],
    ["AssignmentRole", ASSIGNMENT_ROLES, db.AssignmentRole],
    ["LeaveType", LEAVE_TYPES, db.LeaveType],
    ["LeaveStatus", LEAVE_STATUSES, db.LeaveStatus],
    ["EntryStatus", ENTRY_STATUSES, db.EntryStatus],
  ])("%s", (_name, plain, prismaEnum) => {
    expect([...plain].sort()).toEqual(Object.values(prismaEnum).sort());
  });
});
