// Loads fictional sample data. Idempotent: clears master and roster tables, then reloads.
// Run with: npm run db:seed

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { EMPLOYEES, PODS } from "./seed-data/people";
import { BRANDS } from "./seed-data/brands";
import {
  DEFAULT_SETTINGS,
  HOLIDAYS_BY_MONTH,
  LEAVES,
} from "./seed-data/calendar";

const EXPECTED = { employees: 32, singleEmployeeBrands: 16, brands: 20 };

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/** Date-only value stored as UTC midnight, so @db.Date never shifts a day. */
function dateOnly(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

function nextMonth(today = new Date()): { year: number; month: number } {
  const month = today.getMonth() + 2; // getMonth() is 0-based; +1 for 1-based, +1 for next
  return month > 12
    ? { year: today.getFullYear() + 1, month: 1 }
    : { year: today.getFullYear(), month };
}

async function clearAll() {
  // Order matters: children before parents (RosterEntry and Employee→Pod are Restrict).
  await prisma.$transaction([
    prisma.rosterEntry.deleteMany(),
    prisma.roster.deleteMany(),
    prisma.leave.deleteMany(),
    prisma.assignment.deleteMany(),
    prisma.coverageRule.deleteMany(),
    prisma.process.deleteMany(),
    prisma.brand.deleteMany(),
    prisma.holiday.deleteMany(),
    prisma.employee.deleteMany(),
    prisma.pod.deleteMany(),
  ]);
}

async function seedPeople(): Promise<Map<string, string>> {
  const pods = await prisma.pod.createManyAndReturn({
    data: PODS.map((name) => ({ name })),
  });
  const podId = new Map(pods.map((p) => [p.name, p.id]));

  const employees = await prisma.employee.createManyAndReturn({
    data: EMPLOYEES.map((e) => ({
      name: e.name,
      podId: podId.get(e.pod)!,
      isPodLead: e.isPodLead ?? false,
      preferredOffDays: e.preferredOffDays ?? [],
      preferenceStrength: e.preferenceStrength ?? 1,
    })),
  });
  const idByName = new Map(employees.map((e) => [e.name, e.id]));
  const idByKey = new Map(EMPLOYEES.map((e) => [e.key, idByName.get(e.name)!]));

  for (const lead of EMPLOYEES.filter((e) => e.isPodLead)) {
    await prisma.pod.update({
      where: { id: podId.get(lead.pod)! },
      data: { leadEmployeeId: idByKey.get(lead.key) },
    });
  }
  return idByKey;
}

function employeeId(idByKey: Map<string, string>, key: string): string {
  const id = idByKey.get(key);
  if (!id) throw new Error(`Seed data refers to unknown employee "${key}"`);
  return id;
}

/**
 * Splits each employee's 100% evenly across their PRIMARY assignments (e.g. 34/33/33), so someone
 * covering several processes is not DOUBLE_BOOKED. BACKUP assignments keep 100%.
 */
function allocationsFor(): (employeeKey: string) => number {
  const total = new Map<string, number>();
  for (const brand of BRANDS)
    for (const p of brand.processes)
      for (const s of p.staff)
        if ((s.role ?? "PRIMARY") === "PRIMARY")
          total.set(s.employee, (total.get(s.employee) ?? 0) + 1);

  const handedOut = new Map<string, number>();
  return (key) => {
    const n = total.get(key) ?? 1;
    const i = handedOut.get(key) ?? 0;
    handedOut.set(key, i + 1);
    return Math.floor(100 / n) + (i < 100 % n ? 1 : 0); // the first (100 % n) get one extra point
  };
}

async function seedBrands(idByKey: Map<string, string>) {
  const nextAllocation = allocationsFor();
  for (const brand of BRANDS) {
    await prisma.brand.create({
      data: {
        name: brand.name,
        processes: {
          create: brand.processes.map((p) => ({
            name: p.name,
            calendarType: p.calendarType,
            minStaffDefault: p.minStaffDefault ?? 1,
            coverageRules: { create: p.weekdayRules ?? [] },
            assignments: {
              create: p.staff.map((s) => {
                const role = s.role ?? "PRIMARY";
                return {
                  employeeId: employeeId(idByKey, s.employee),
                  role,
                  allocationPercent:
                    role === "PRIMARY" ? nextAllocation(s.employee) : 100,
                };
              }),
            },
          })),
        },
      },
    });
  }
}

async function seedCalendar(idByKey: Map<string, string>) {
  const { year, month } = nextMonth();

  await prisma.holiday.createMany({
    data: HOLIDAYS_BY_MONTH[month].map(([day, name]) => ({
      date: dateOnly(year, month, day),
      name,
    })),
  });

  await prisma.leave.createMany({
    data: LEAVES.map((l) => ({
      employeeId: employeeId(idByKey, l.employee),
      fromDate: dateOnly(year, month, l.fromDay),
      toDate: dateOnly(year, month, l.toDay),
      type: l.type,
      status: "APPROVED",
      note: l.note,
    })),
  });

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.setting.upsert({
      where: { key },
      create: { key, value },
      update: { value },
    });
  }
  return { year, month };
}

/** Counts come from the database, not the seed arrays, so the summary reflects what was saved. */
async function summarize(target: { year: number; month: number }) {
  const [employees, brands, processes, holidays, leaves, primaries] =
    await Promise.all([
      prisma.employee.count(),
      prisma.brand.count(),
      prisma.process.count(),
      prisma.holiday.count(),
      prisma.leave.count(),
      prisma.assignment.findMany({
        where: { role: "PRIMARY" },
        select: { employeeId: true, process: { select: { brandId: true } } },
      }),
    ]);

  // A brand's headcount = distinct PRIMARY employees across its processes (BACKUPs don't count).
  const staffByBrand = new Map<string, Set<string>>();
  for (const a of primaries) {
    const set = staffByBrand.get(a.process.brandId) ?? new Set<string>();
    set.add(a.employeeId);
    staffByBrand.set(a.process.brandId, set);
  }
  const single = [...staffByBrand.values()].filter((s) => s.size === 1).length;
  const multi = [...staffByBrand.values()].filter((s) => s.size > 1).length;
  const pct = brands ? Math.round((single / brands) * 100) : 0;
  const monthLabel = `${target.year}-${String(target.month).padStart(2, "0")}`;

  console.log("\nSeed complete");
  console.log("─────────────────────────────────");
  console.log(`Employees:               ${employees}`);
  console.log(`Brands:                  ${brands}`);
  console.log(`  Single-employee:       ${single} (${pct}%)`);
  console.log(`  Multi-employee:        ${multi}`);
  console.log(`Processes:               ${processes}`);
  console.log(`${`Holidays (${monthLabel}):`.padEnd(25)}${holidays}`);
  console.log(`Approved leaves:         ${leaves}`);
  console.log("─────────────────────────────────");

  const problems: string[] = [];
  if (employees !== EXPECTED.employees)
    problems.push(`expected ${EXPECTED.employees} employees, got ${employees}`);
  if (brands !== EXPECTED.brands)
    problems.push(`expected ${EXPECTED.brands} brands, got ${brands}`);
  if (single !== EXPECTED.singleEmployeeBrands)
    problems.push(
      `expected ${EXPECTED.singleEmployeeBrands} single-employee brands, got ${single}`,
    );
  if (problems.length)
    throw new Error(`Seed data does not match targets: ${problems.join("; ")}`);
}

async function main() {
  await clearAll();
  const idByKey = await seedPeople();
  await seedBrands(idByKey);
  const target = await seedCalendar(idByKey);
  await summarize(target);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
