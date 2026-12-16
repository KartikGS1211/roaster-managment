import Link from "next/link";
import { Suspense } from "react";
import { RosterGrid } from "@/components/roster/roster-grid";
import { RosterLegend } from "@/components/roster/roster-legend";
import { SubjectPicker } from "@/components/roster/subject-picker";
import { Badge } from "@/components/ui/badge";
import { chooseId, getRosterView, rosterGrid, viewIndex } from "@/lib/rosters/view-data";

export default function PodPage(props: PageProps<"/roster/[id]/pod">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading pod…</p>}>
      <PodView {...props} />
    </Suspense>
  );
}

async function PodView({ params, searchParams }: PageProps<"/roster/[id]/pod">) {
  const result = await getRosterView((await params).id);
  if (!("view" in result)) return null;
  const { view } = result;

  const pods = view.pods.filter((p) => view.employees.some((e) => e.podId === p.id));
  const podId = chooseId(pods.map((p) => p.id), (await searchParams).pod);
  const pod = pods.find((p) => p.id === podId);
  if (!pod) return <p className="text-sm text-muted-foreground">No pods in this roster.</p>;

  const ix = viewIndex(view);
  const members = view.employees.filter((e) => e.podId === pod.id);
  const grid = rosterGrid(view, new Set(members.map((m) => m.id)));
  const brandsOf = new Map(grid.pods.flatMap((p) => p.employees.map((e) => [e.id, e.brands] as const)));
  const lead = members.find((m) => m.id === pod.leadEmployeeId);

  return (
    <div className="space-y-4">
      <SubjectPicker param="pod" label="Pod" value={pod.id} options={pods.map((p) => ({ value: p.id, label: p.name }))} />

      <section className="space-y-2">
        <p className="text-sm">
          <span className="text-muted-foreground">Pod lead: </span>
          <span className="font-medium">{lead?.name ?? "No lead set"}</span>
          <span className="text-muted-foreground"> · {members.length} members</span>
        </p>
        <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {members.map((m) => {
            const sole = ix.assignmentsOf(m.id).filter((a) => ix.assigneesOf(a.processId).length === 1).length;
            return (
              <li key={m.id} className="flex flex-wrap items-center gap-1.5">
                <Link href={`/roster/${view.roster.id}/employee?employee=${m.id}`} className="font-medium hover:underline">
                  {m.name}
                </Link>
                {m.id === pod.leadEmployeeId && <Badge>Lead</Badge>}
                {sole > 0 && <Badge variant="secondary">Sole resource ×{sole}</Badge>}
                <span className="text-xs text-muted-foreground">{brandsOf.get(m.id)}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <RosterLegend />
      <RosterGrid grid={grid} />
    </div>
  );
}
