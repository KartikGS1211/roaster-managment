// POST /api/roster/:id/publish  { note?: string }
// Publishes the roster (it becomes read-only). While HARD issues exist it answers 409
// NOTE_REQUIRED with the list of issues, unless a note explains why they are accepted.
import { handle, parse, parseBody } from "@/lib/api/http";
import { publishBodySchema, rosterIdSchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { publishRoster } from "@/lib/rosters/mutations";

export const POST = handle(async (request, ctx: RouteContext<"/api/roster/[id]/publish">) => {
  const id = parse(rosterIdSchema, (await ctx.params).id, "INVALID_ID", "Roster id is invalid");
  const { note } = await parseBody(request, publishBodySchema);
  return Response.json(await publishRoster(prisma, id, note));
});
