import { Suspense } from "react";
import { BrandCoverage } from "@/components/roster/brand-coverage";
import { SubjectPicker } from "@/components/roster/subject-picker";
import { dateColumns } from "@/lib/rosters/grid";
import { chooseId, getRosterView, viewIndex } from "@/lib/rosters/view-data";
import { brandView } from "@/lib/rosters/views";

export default function BrandPage(props: PageProps<"/roster/[id]/brand">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading brand…</p>}>
      <BrandViewPage {...props} />
    </Suspense>
  );
}

async function BrandViewPage({ params, searchParams }: PageProps<"/roster/[id]/brand">) {
  const result = await getRosterView((await params).id);
  if (!("view" in result)) return null;
  const { view } = result;

  const brands = [...view.input.brands].sort((a, b) => a.name.localeCompare(b.name));
  const brandId = chooseId(brands.map((b) => b.id), (await searchParams).brand);
  const brand = brands.find((b) => b.id === brandId);
  if (!brand) return <p className="text-sm text-muted-foreground">No active brands.</p>;

  const processes = brandView(viewIndex(view), brand.id);
  const dates = dateColumns(view.roster.month, view.input.holidays, view.issues.filter((i) => i.brandId === brand.id));
  // Open on the first day with a gap, so problems are visible straight away.
  const firstGap = dates.find((d) => processes.some((p) => p.coverage.find((c) => c.date === d.date)?.state === "GAP"));
  const people = new Set(processes.flatMap((p) => p.assignees.map((a) => a.employeeId))).size;

  return (
    <div className="space-y-4">
      <SubjectPicker param="brand" label="Brand" value={brand.id} options={brands.map((b) => ({ value: b.id, label: b.name }))} />
      <p className="text-sm text-muted-foreground">
        {processes.length} process{processes.length === 1 ? "" : "es"} · {people} employee{people === 1 ? "" : "s"}
      </p>
      <BrandCoverage key={brand.id} rosterId={view.roster.id} processes={processes} dates={dates} initialDate={(firstGap ?? dates[0]).date} />
    </div>
  );
}
