// POST /api/roster/generate  { month: "YYYY-MM" }
// Generates a roster for the month, saves it as a new DRAFT version, returns its issues.
import { handle, parseBody } from "@/lib/api/http";
import { generateBodySchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/db";
import { generateAndSaveRoster } from "@/lib/rosters/generate-and-save";

export const POST = handle(async (request) => {
  const { month } = await parseBody(request, generateBodySchema);
  const result = await generateAndSaveRoster(prisma, month);
  return Response.json(result, { status: 201 });
});
