// PATCH /api/roster/:id/entry  { employeeId, date: "YYYY-MM-DD", status }
// Manually edits one cell (isManual = true), logs the edit for undo, and returns the fresh issues.
import { handle, parse, parseBody } from "@/lib/api/http";
import { entryEditBodySchema, rosterIdSchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { updateRosterEntry } from "@/lib/rosters/edits";

export const PATCH = handle(async (request, ctx: RouteContext<"/api/roster/[id]/entry">) => {
  const id = parse(rosterIdSchema, (await ctx.params).id, "INVALID_ID", "Roster id is invalid");
  const edit = await parseBody(request, entryEditBodySchema);
  return Response.json(await updateRosterEntry(prisma, id, edit));
});
