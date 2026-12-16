// POST /api/roster/:id/leave  { employeeId, fromDate, toDate, type, status, note? }
// Saves the leave, changes only that employee's leave days in this roster, re-validates, and
// returns the fresh issues plus an impact summary (new HARD issues, brands and processes hit).
import { z } from "zod";
import { leaveSchema } from "@/lib/admin/schemas";
import { handle, parse, parseBody } from "@/lib/api/http";
import { rosterIdSchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { addLeaveToRoster } from "@/lib/rosters/leave";

export const POST = handle(async (request, ctx: RouteContext<"/api/roster/[id]/leave">) => {
  const id = parse(rosterIdSchema, (await ctx.params).id, "INVALID_ID", "Roster id is invalid");
  // The admin form always sends a note; API callers may leave it out.
  const raw = await parseBody(request, z.record(z.string(), z.unknown()));
  const leave = parse(leaveSchema, { note: null, ...raw }, "INVALID_BODY", "Request body is invalid");
  return Response.json(await addLeaveToRoster(prisma, id, leave), { status: 201 });
});
