// POST /api/roster/:id/undo  { editId?: string }
// Undoes the newest manual edit. With editId, only if that edit is still the newest (409 otherwise).
import { handle, parse, parseBody } from "@/lib/api/http";
import { rosterIdSchema, undoBodySchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { undoLastEdit } from "@/lib/rosters/edits";

export const POST = handle(async (request, ctx: RouteContext<"/api/roster/[id]/undo">) => {
  const id = parse(rosterIdSchema, (await ctx.params).id, "INVALID_ID", "Roster id is invalid");
  const { editId } = await parseBody(request, undoBodySchema);
  return Response.json(await undoLastEdit(prisma, id, editId));
});
