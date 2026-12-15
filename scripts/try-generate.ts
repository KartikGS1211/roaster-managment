// Runs the roster generator against the database and prints a summary. Read-only: saves nothing.
// Usage: npm run try:generate            (next month)
//        npm run try:generate -- 2027-01 (a specific month)

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { loadRosterInputs } from "../src/lib/data/load-roster-inputs";
import { generateRoster } from "../src/lib/scheduler/generate";

function nextMonth(today = new Date()): string {
  const d = new Date(Date.UTC(today.getFullYear(), today.getMonth() + 1, 1));
  return d.toISOString().slice(0, 7);
}

function countBy<T>(items: T[], key: (item: T) => string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) counts[key(item)] = (counts[key(item)] ?? 0) + 1;
  return counts;
}

async function main() {
  const month = process.argv[2] ?? nextMonth();
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error(`Month must be YYYY-MM, got "${month}"`);

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    const input = await loadRosterInputs(prisma, month);
    const started = performance.now();
    const result = generateRoster(input);
    const ms = Math.round(performance.now() - started);

    const names = new Map(input.employees.map((e) => [e.id, e.name]));
    const hard = result.issues.filter((i) => i.severity === "HARD");

    console.log(`\nRoster for ${month} (generated in ${ms} ms, nothing saved)`);
    console.log("──────────────────────────────────────────");
    console.log(`Employees rostered:  ${new Set(result.entries.map((e) => e.employeeId)).size}`);
    console.log(`Entries by status:   ${JSON.stringify(countBy(result.entries, (e) => e.status))}`);
    console.log(`Issues:              ${result.issues.length} (HARD ${hard.length}, SOFT ${result.issues.length - hard.length})`);
    for (const [type, n] of Object.entries(countBy(result.issues, (i) => `${i.severity} ${i.type}`)).sort()) {
      console.log(`  ${type.padEnd(30)}${n}`);
    }
    console.log(`Repairs made:        ${result.repairs.length}`);
    for (const r of result.repairs.slice(0, 5)) {
      console.log(`  ${names.get(r.employeeId)} (${r.role}): weekly off ${r.from} → ${r.to}`);
    }
    console.log(`Comp-off credits:    ${result.compOffCredits.length}`);
    if (hard.length > 0) {
      console.log("\nFirst HARD issues:");
      for (const issue of hard.slice(0, 8)) console.log(`  - ${issue.message}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
