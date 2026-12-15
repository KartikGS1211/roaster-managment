// Small helpers that keep route handlers thin: parse input with Zod, map errors to JSON.

import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { AppError } from "../errors";

/** Every error response has this shape. */
export type ApiError = { error: { code: string; message: string; details?: unknown } };

export function errorResponse(status: number, code: string, message: string, details?: unknown): Response {
  const body: ApiError = { error: { code, message, ...(details === undefined ? {} : { details }) } };
  return Response.json(body, { status });
}

/** Parses a JSON body. An empty body is treated as {} so optional-only bodies can be omitted. */
export async function parseBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.infer<S>> {
  const text = await request.text();
  let json: unknown;
  try {
    json = text.trim() === "" ? {} : JSON.parse(text);
  } catch {
    throw new AppError(400, "INVALID_JSON", "Request body must be valid JSON");
  }
  return parse(schema, json, "INVALID_BODY", "Request body is invalid");
}

export function parse<S extends z.ZodType>(schema: S, value: unknown, code: string, message: string): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ path: i.path.join(".") || "(root)", message: i.message }));
    throw new AppError(400, code, message, details);
  }
  return result.data;
}

/** Wraps a route handler: AppErrors become their status + JSON; anything else is a logged 500. */
export function handle<C>(fn: (request: Request, context: C) => Promise<Response>) {
  return async (request: Request, context: C): Promise<Response> => {
    try {
      return await fn(request, context);
    } catch (error) {
      // Let Next.js handle its own control-flow errors (e.g. connection() ending a prerender at build time).
      unstable_rethrow(error);
      if (error instanceof AppError) return errorResponse(error.status, error.code, error.message, error.details);
      console.error("Unhandled API error:", error);
      // Don't echo internal details (they can include connection info).
      return errorResponse(500, "INTERNAL", "Something went wrong on the server. Check the server logs.");
    }
  };
}
