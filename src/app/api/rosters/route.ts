// GET /api/rosters?month=YYYY-MM — saved rosters, newest month and version first.
import { connection } from "next/server";
import { handle, parse } from "@/lib/api/http";
import { listQuerySchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { listRosters } from "@/lib/rosters/queries";

export const GET = handle(async (request) => {
  await connection(); // always run at request time (never prerendered)
  const query = Object.fromEntries(new URL(request.url).searchParams);
  const { month } = parse(listQuerySchema, query, "INVALID_QUERY", "Query string is invalid");
  return Response.json({ rosters: await listRosters(prisma, month) });
});
