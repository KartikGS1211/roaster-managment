// GET /api/roster/:id — the roster, its entries, and freshly validated issues.
import { connection } from "next/server";
import { handle, parse } from "@/lib/api/http";
import { rosterIdSchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { getRosterWithIssues } from "@/lib/rosters/queries";

export const GET = handle(async (_request, ctx: RouteContext<"/api/roster/[id]">) => {
  await connection(); // always run at request time (never prerendered)
  const id = parse(rosterIdSchema, (await ctx.params).id, "INVALID_ID", "Roster id is invalid");
  const { roster, entries, issues, summary } = await getRosterWithIssues(prisma, id);
  return Response.json({ roster, entries, issues, summary });
});
