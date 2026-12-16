// GET /api/roster/:id — the roster, its entries, and freshly validated issues.
// DELETE /api/roster/:id — deletes a DRAFT roster with its entries, edits and covers (409 if published).
import { connection } from "next/server";
import { handle, parse } from "@/lib/api/http";
import { rosterIdSchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { deleteDraft } from "@/lib/rosters/delete";
import { getRosterWithIssues } from "@/lib/rosters/queries";

export const GET = handle(async (_request, ctx: RouteContext<"/api/roster/[id]">) => {
  await connection(); // always run at request time (never prerendered)
  const id = parse(rosterIdSchema, (await ctx.params).id, "INVALID_ID", "Roster id is invalid");
  const { roster, entries, issues, summary } = await getRosterWithIssues(prisma, id);
  return Response.json({ roster, entries, issues, summary });
});

export const DELETE = handle(async (_request, ctx: RouteContext<"/api/roster/[id]">) => {
  const id = parse(rosterIdSchema, (await ctx.params).id, "INVALID_ID", "Roster id is invalid");
  return Response.json(await deleteDraft(prisma, id));
});
