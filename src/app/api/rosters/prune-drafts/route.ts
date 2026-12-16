// GET  /api/rosters/prune-drafts — the drafts that would be removed (all but each month's newest draft).
// POST /api/rosters/prune-drafts  { ids } — deletes those of the given ids that are still prunable.
import { connection } from "next/server";
import { handle, parseBody } from "@/lib/api/http";
import { pruneDraftsBodySchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { listPrunableDrafts, pruneDrafts } from "@/lib/rosters/delete";

export const GET = handle(async () => {
  await connection(); // always run at request time (never prerendered)
  return Response.json({ drafts: await listPrunableDrafts(prisma) });
});

export const POST = handle(async (request) => {
  const { ids } = await parseBody(request, pruneDraftsBodySchema);
  return Response.json(await pruneDrafts(prisma, ids));
});
