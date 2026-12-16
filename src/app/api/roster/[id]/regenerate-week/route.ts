// POST /api/roster/:id/regenerate-week  { from: "YYYY-MM-DD", to: "YYYY-MM-DD" }
// Re-runs the generator for the Mon–Sun weeks touching from..to only, keeping manual cells and
// every other week. Refuses (changes nothing) if that would add HARD issues.
import { handle, parse, parseBody } from "@/lib/api/http";
import { regenerateWeekBodySchema, rosterIdSchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { regenerateWeeks } from "@/lib/rosters/leave";

export const POST = handle(async (request, ctx: RouteContext<"/api/roster/[id]/regenerate-week">) => {
  const id = parse(rosterIdSchema, (await ctx.params).id, "INVALID_ID", "Roster id is invalid");
  const range = await parseBody(request, regenerateWeekBodySchema);
  return Response.json(await regenerateWeeks(prisma, id, range));
});
