// POST /api/roster/:id/reopen — makes a published roster an editable draft again.
import { handle, parse } from "@/lib/api/http";
import { rosterIdSchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { reopenRoster } from "@/lib/rosters/mutations";

export const POST = handle(async (_request, ctx: RouteContext<"/api/roster/[id]/reopen">) => {
  const id = parse(rosterIdSchema, (await ctx.params).id, "INVALID_ID", "Roster id is invalid");
  return Response.json(await reopenRoster(prisma, id));
});
