// POST /api/roster/:id/publish  { force?: boolean }
// Publishes the roster. 409 while HARD issues exist, unless force is true.
import { handle, parse, parseBody } from "@/lib/api/http";
import { publishBodySchema, rosterIdSchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { publishRoster } from "@/lib/rosters/mutations";

export const POST = handle(async (request, ctx: RouteContext<"/api/roster/[id]/publish">) => {
  const id = parse(rosterIdSchema, (await ctx.params).id, "INVALID_ID", "Roster id is invalid");
  const { force = false } = await parseBody(request, publishBodySchema);
  return Response.json(await publishRoster(prisma, id, force));
});
