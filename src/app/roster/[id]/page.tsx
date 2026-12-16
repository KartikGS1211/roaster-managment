import { Suspense } from "react";
import { CompanyRoster } from "@/components/roster/company-roster";
import { getRosterView, issuesPanelData, rosterGrid } from "@/lib/rosters/view-data";

export default function CompanyRosterPage({ params }: PageProps<"/roster/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading grid…</p>}>
      <CompanyGrid params={params} />
    </Suspense>
  );
}

async function CompanyGrid({ params }: { params: Promise<{ id: string }> }) {
  const result = await getRosterView((await params).id);
  if (!("view" in result)) return null; // the layout explains what went wrong
  const { view } = result;
  return (
    <CompanyRoster
      rosterId={view.roster.id}
      month={view.roster.month}
      editable={view.roster.status !== "PUBLISHED"}
      grid={rosterGrid(view)}
      issues={issuesPanelData(view)}
      lastEdit={view.lastEdit}
    />
  );
}
