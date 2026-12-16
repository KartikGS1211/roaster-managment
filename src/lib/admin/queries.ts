// Read-side for the admin screens: plain, serializable rows with friendly names instead of ids.

import { prisma } from "@/lib/db";
import { fromDbDate } from "@/lib/loadRosterInput";
import type { AssignmentRole, CalendarType, LeaveStatus, LeaveType } from "@/lib/types";
import { processLabel } from "@/lib/validator/messages";

export type Option = { value: string; label: string };

const inactive = (label: string, active: boolean) => (active ? label : `${label} (inactive)`);

export async function listPods() {
  const pods = await prisma.pod.findMany({
    orderBy: { name: "asc" },
    include: { lead: { select: { name: true } }, members: { select: { id: true, name: true }, orderBy: { name: "asc" } } },
  });
  return pods.map((p) => ({
    id: p.id,
    name: p.name,
    leadEmployeeId: p.leadEmployeeId,
    leadName: p.lead?.name ?? null,
    members: p.members.map((m) => ({ value: m.id, label: m.name })),
  }));
}
export type PodRow = Awaited<ReturnType<typeof listPods>>[number];

export async function listEmployees() {
  const rows = await prisma.employee.findMany({
    orderBy: { name: "asc" },
    include: { pod: { select: { name: true } }, _count: { select: { assignments: true, ledPods: true } } },
  });
  return rows.map((e) => ({
    id: e.id,
    name: e.name,
    podId: e.podId,
    podName: e.pod.name,
    active: e.active,
    isLead: e._count.ledPods > 0,
    weeklyOffsPerWeek: e.weeklyOffsPerWeek,
    maxConsecutiveWorkDays: e.maxConsecutiveWorkDays,
    preferredOffDays: e.preferredOffDays,
    preferenceStrength: e.preferenceStrength,
    assignmentCount: e._count.assignments,
  }));
}
export type EmployeeRow = Awaited<ReturnType<typeof listEmployees>>[number];

export async function listBrands() {
  const rows = await prisma.brand.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { processes: true } } } });
  return rows.map((b) => ({ id: b.id, name: b.name, active: b.active, processCount: b._count.processes }));
}
export type BrandRow = Awaited<ReturnType<typeof listBrands>>[number];

export async function listProcesses() {
  const rows = await prisma.process.findMany({
    orderBy: [{ brand: { name: "asc" } }, { name: "asc" }],
    include: { brand: true, _count: { select: { assignments: true, coverageRules: true } } },
  });
  return rows.map((p) => ({
    id: p.id,
    brandId: p.brandId,
    brandName: p.brand.name,
    name: p.name,
    calendarType: p.calendarType as CalendarType,
    minStaffDefault: p.minStaffDefault,
    assigneeCount: p._count.assignments,
    ruleCount: p._count.coverageRules,
  }));
}
export type ProcessRow = Awaited<ReturnType<typeof listProcesses>>[number];

export async function listCoverageRules() {
  const rows = await prisma.coverageRule.findMany({ include: { process: { include: { brand: true } } } });
  return rows
    .map((r) => ({
      id: r.id,
      processId: r.processId,
      processLabel: processLabel(r.process.brand.name, r.process.name),
      calendarType: r.process.calendarType as CalendarType,
      dayOfWeek: r.dayOfWeek,
      date: r.date ? fromDbDate(r.date) : null,
      minStaff: r.minStaff,
    }))
    .sort((a, b) => a.processLabel.localeCompare(b.processLabel) || (a.date ?? "").localeCompare(b.date ?? "") || (a.dayOfWeek ?? -1) - (b.dayOfWeek ?? -1));
}
export type CoverageRuleRow = Awaited<ReturnType<typeof listCoverageRules>>[number];

export async function listAssignments() {
  const rows = await prisma.assignment.findMany({
    include: { employee: true, process: { include: { brand: true, _count: { select: { assignments: true } } } } },
  });
  return rows
    .map((a) => ({
      id: a.id,
      employeeId: a.employeeId,
      employeeName: a.employee.name,
      employeeActive: a.employee.active,
      processId: a.processId,
      processName: a.process.name,
      brandId: a.process.brandId,
      brandName: a.process.brand.name,
      role: a.role as AssignmentRole,
      allocationPercent: a.allocationPercent,
      /** Everyone assigned to this process (any role). 1 means a sole resource. */
      employeesOnProcess: a.process._count.assignments,
    }))
    .sort((a, b) => a.brandName.localeCompare(b.brandName) || a.processName.localeCompare(b.processName) || a.employeeName.localeCompare(b.employeeName));
}
export type AssignmentRow = Awaited<ReturnType<typeof listAssignments>>[number];

export async function listHolidays() {
  const rows = await prisma.holiday.findMany({ orderBy: { date: "asc" } });
  return rows.map((h) => ({ id: h.id, date: fromDbDate(h.date), name: h.name }));
}
export type HolidayRow = Awaited<ReturnType<typeof listHolidays>>[number];

export async function listLeaves() {
  const rows = await prisma.leave.findMany({ orderBy: { fromDate: "desc" }, include: { employee: true } });
  return rows.map((l) => ({
    id: l.id,
    employeeId: l.employeeId,
    employeeName: l.employee.name,
    fromDate: fromDbDate(l.fromDate),
    toDate: fromDbDate(l.toDate),
    type: l.type as LeaveType,
    status: l.status as LeaveStatus,
    note: l.note,
  }));
}
export type LeaveRow = Awaited<ReturnType<typeof listLeaves>>[number];

// ── Select options ──

export async function podOptions(): Promise<Option[]> {
  const pods = await prisma.pod.findMany({ orderBy: { name: "asc" } });
  return pods.map((p) => ({ value: p.id, label: p.name }));
}

export async function employeeOptions(): Promise<Option[]> {
  const rows = await prisma.employee.findMany({ orderBy: { name: "asc" } });
  return rows.map((e) => ({ value: e.id, label: inactive(e.name, e.active) }));
}

export async function brandOptions(): Promise<Option[]> {
  const rows = await prisma.brand.findMany({ orderBy: { name: "asc" } });
  return rows.map((b) => ({ value: b.id, label: inactive(b.name, b.active) }));
}

export async function processOptions(): Promise<(Option & { brandId: string })[]> {
  const rows = await prisma.process.findMany({ include: { brand: true }, orderBy: [{ brand: { name: "asc" } }, { name: "asc" }] });
  return rows.map((p) => ({ value: p.id, label: inactive(processLabel(p.brand.name, p.name), p.brand.active), brandId: p.brandId }));
}

/** Current settings; a missing key comes back undefined so the form can show it empty. */
export async function readSettings() {
  const rows = await prisma.setting.findMany();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    weeklyOffsPerWeek: typeof map.weeklyOffsPerWeek === "number" ? map.weeklyOffsPerWeek : undefined,
    maxConsecutiveWorkDays: typeof map.maxConsecutiveWorkDays === "number" ? map.maxConsecutiveWorkDays : undefined,
    compOffOnHolidayWork: typeof map.compOffOnHolidayWork === "boolean" ? map.compOffOnHolidayWork : undefined,
  };
}
