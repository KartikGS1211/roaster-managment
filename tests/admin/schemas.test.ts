import { describe, expect, it } from "vitest";
import {
  assignmentSchema,
  coverageRuleSchema,
  employeeSchema,
  leaveSchema,
  podSchema,
  processSchema,
} from "@/lib/admin/schemas";

const errorsOf = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((result.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]));

describe("admin schemas", () => {
  it("trims names and rejects blank ones", () => {
    expect(podSchema.parse({ name: "  Pod Lotus ", leadEmployeeId: "" })).toEqual({ name: "Pod Lotus", leadEmployeeId: null });
    expect(errorsOf(podSchema.safeParse({ name: "   ", leadEmployeeId: "" }))).toEqual({ name: "Pod name is required" });
  });

  it("validates a new employee and explains each bad field", () => {
    const ok = {
      name: "Asha Rao",
      podId: "pod1",
      active: true,
      weeklyOffsPerWeek: 1,
      maxConsecutiveWorkDays: 6,
      preferredOffDays: [0, 6],
      preferenceStrength: 1,
    };
    expect(employeeSchema.safeParse(ok).success).toBe(true);
    expect(
      errorsOf(employeeSchema.safeParse({ ...ok, podId: "", weeklyOffsPerWeek: 8, maxConsecutiveWorkDays: "", preferredOffDays: [1, 1] })),
    ).toEqual({
      podId: "Choose a pod",
      weeklyOffsPerWeek: "Weekly offs per week must be at most 7",
      maxConsecutiveWorkDays: "Max consecutive work days must be a number",
      preferredOffDays: "Each day can be picked once",
    });
  });

  it("accepts only the known calendar types for a process", () => {
    const base = { brandId: "b1", name: "CS", minStaffDefault: 1 };
    expect(processSchema.safeParse({ ...base, calendarType: "ALL_365" }).success).toBe(true);
    expect(errorsOf(processSchema.safeParse({ ...base, calendarType: "" }))).toEqual({ calendarType: "Choose a calendar type" });
  });

  it("a coverage rule needs a weekday or a real date, depending on its kind", () => {
    expect(coverageRuleSchema.parse({ kind: "WEEKDAY", processId: "p1", dayOfWeek: "1", date: "", minStaff: 2 })).toEqual({
      kind: "WEEKDAY",
      processId: "p1",
      dayOfWeek: 1,
      minStaff: 2,
    });
    expect(coverageRuleSchema.parse({ kind: "DATE", processId: "p1", dayOfWeek: "", date: "2027-01-26", minStaff: 0 })).toEqual({
      kind: "DATE",
      processId: "p1",
      date: "2027-01-26",
      minStaff: 0,
    });
    expect(errorsOf(coverageRuleSchema.safeParse({ kind: "WEEKDAY", processId: "p1", dayOfWeek: "", minStaff: 1 }))).toEqual({
      dayOfWeek: "Choose a weekday",
    });
    expect(errorsOf(coverageRuleSchema.safeParse({ kind: "DATE", processId: "p1", date: "2027-02-30", minStaff: 1 }))).toEqual({
      date: "Date must be a valid date",
    });
    expect(errorsOf(coverageRuleSchema.safeParse({ kind: "WEEKDAY", processId: "p1", dayOfWeek: "3", minStaff: -1 }))).toEqual({
      minStaff: "Minimum staff must be at least 0",
    });
  });

  it("allocation must be 1-100%", () => {
    const base = { employeeId: "e1", processId: "p1", role: "PRIMARY" };
    expect(assignmentSchema.safeParse({ ...base, allocationPercent: 100 }).success).toBe(true);
    expect(errorsOf(assignmentSchema.safeParse({ ...base, allocationPercent: 0 }))).toEqual({
      allocationPercent: "Allocation must be at least 1",
    });
    expect(errorsOf(assignmentSchema.safeParse({ ...base, allocationPercent: 120.5 }))).toMatchObject({
      allocationPercent: expect.any(String),
    });
  });

  it("leave must end on or after it starts; an empty note becomes null", () => {
    const base = { employeeId: "e1", type: "PLANNED", status: "APPROVED", note: "" };
    expect(leaveSchema.parse({ ...base, fromDate: "2027-01-10", toDate: "2027-01-10" }).note).toBeNull();
    expect(errorsOf(leaveSchema.safeParse({ ...base, fromDate: "2027-01-12", toDate: "2027-01-10" }))).toEqual({
      toDate: "To date must be on or after From date",
    });
  });
});
