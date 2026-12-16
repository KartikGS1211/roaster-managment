import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RosterList } from "@/components/roster/roster-list";
import { prisma } from "@/lib/db";
import { listRostersWithIssueCounts } from "@/lib/rosters/queries";

export default function RostersPage() {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Rosters</h1>
        <p className="text-sm text-muted-foreground">
          Every saved version. To make a new one, use{" "}
          <Link href="/" className="underline underline-offset-4">
            Generate roster
          </Link>{" "}
          on the dashboard.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading rosters…</p>}>
        <Rosters />
      </Suspense>
    </div>
  );
}

async function Rosters() {
  await connection();
  return <RosterList rosters={await listRostersWithIssueCounts(prisma)} />;
}
