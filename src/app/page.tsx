import { connection } from "next/server";
import { Suspense } from "react";
import { GenerateRosterCard } from "@/components/roster/generate-roster-card";
import { RosterList } from "@/components/roster/roster-list";
import { prisma } from "@/lib/db";
import { listPrunableDrafts } from "@/lib/rosters/delete";
import { listRostersWithIssueCounts } from "@/lib/rosters/queries";

export default function Home() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Generate a monthly roster, then open it to review coverage and issues.</p>
      </div>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading rosters…</p>}>
        <DashboardData />
      </Suspense>
    </div>
  );
}

async function DashboardData() {
  await connection(); // fresh data on every request
  const [rosters, prunable] = await Promise.all([listRostersWithIssueCounts(prisma), listPrunableDrafts(prisma)]);
  return (
    <>
      <GenerateRosterCard defaultMonth={nextMonth()} />
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Rosters</h2>
        <p className="text-sm text-muted-foreground">Issue counts are re-checked against today&apos;s data each time this page loads.</p>
        <RosterList rosters={rosters} prunable={prunable} />
      </section>
    </>
  );
}

function nextMonth(today = new Date()): string {
  return new Date(Date.UTC(today.getFullYear(), today.getMonth() + 1, 1)).toISOString().slice(0, 7);
}
