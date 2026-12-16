// POST /api/roster/:id/reset-manual
// Puts every manually edited cell back to its generated status and clears the edit history.
import { handle, parse } from "@/lib/api/http";
import { rosterIdSchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { resetManualEdits } from "@/lib/rosters/edits";

export const POST = handle(async (_request, ctx: RouteContext<"/api/roster/[id]/reset-manual">) => {
  const id = parse(rosterIdSchema, (await ctx.params).id, "INVALID_ID", "Roster id is invalid");
  return Response.json(await resetManualEdits(prisma, id));
});
