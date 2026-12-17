// GET /api/roster/:id/export/roster — the grid as CSV (employees x dates, status codes).
// GET /api/roster/:id/export/issues — the roster's current issues as CSV.
import { connection } from "next/server";
import { handle, parse } from "@/lib/api/http";
import { rosterIdSchema } from "@/lib/api/schemas";
import { AppError, notFound } from "@/lib/errors";
import { issuesCsv, rosterGridCsv } from "@/lib/rosters/csv";
import { getRosterView, rosterGrid } from "@/lib/rosters/view-data";

const KINDS = ["roster", "issues"] as const;

export const GET = handle(async (_request, ctx: RouteContext<"/api/roster/[id]/export/[kind]">) => {
  await connection(); // always run at request time (never prerendered)
  const params = await ctx.params;
  const id = parse(rosterIdSchema, params.id, "INVALID_ID", "Roster id is invalid");
  const kind = KINDS.find((k) => k === params.kind);
  if (!kind) throw notFound(`Unknown export "${params.kind}". Use "roster" or "issues".`);

  const result = await getRosterView(id);
  if ("notFound" in result) throw notFound(`Roster ${id} not found`);
  if ("error" in result) throw new AppError(422, "INVALID_DATA", result.error);
  const { view } = result;

  const csv =
    kind === "roster"
      ? rosterGridCsv(rosterGrid(view))
      : issuesCsv(view.issues, {
          employees: Object.fromEntries(view.employees.map((e) => [e.id, e.name])),
          brands: Object.fromEntries(view.input.brands.map((b) => [b.id, b.name])),
          processes: Object.fromEntries(view.input.processes.map((p) => [p.id, p.name])),
        });
  const filename = `${kind}-${view.roster.month}-v${view.roster.version}.csv`;
  // The byte-order mark makes Excel read the file as UTF-8.
  return new Response("\uFEFF" + csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
});
