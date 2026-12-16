// POST /api/roster/:id/assign-backup  { processId, date: "YYYY-MM-DD", employeeId }
// Puts a suggested backup to WORKING on a coverage gap (with a one-day cover if needed) and
// returns the fresh issues. 409 when the gap is gone or the employee no longer qualifies.
import { handle, parse, parseBody } from "@/lib/api/http";
import { assignBackupBodySchema, rosterIdSchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { assignBackup } from "@/lib/rosters/edits";

export const POST = handle(async (request, ctx: RouteContext<"/api/roster/[id]/assign-backup">) => {
  const id = parse(rosterIdSchema, (await ctx.params).id, "INVALID_ID", "Roster id is invalid");
  const body = await parseBody(request, assignBackupBodySchema);
  return Response.json(await assignBackup(prisma, id, body));
});
