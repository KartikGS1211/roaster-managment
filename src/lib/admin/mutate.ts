// Shared plumbing for admin server actions: validate input, run the change, turn every failure
// into a friendly message for a toast, and refresh the page so tables show the new data.

import { refresh } from "next/cache";
import type { z } from "zod";
import { AppError } from "../errors";

export type ActionResult =
  | { ok: true; message: string; warning?: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

/** What a change returns: the success message, optionally with a warning to show beside it. */
export type Done = string | { message: string; warning?: string };

/** A rule the user broke (e.g. "pod still has members"). Shown as-is in the toast. */
export class UserError extends AppError {
  constructor(message: string) {
    super(409, "USER_ERROR", message);
  }
}

type Messages = {
  /** Shown when a unique constraint fails, e.g. "A brand called X already exists". */
  duplicate?: string;
};

/** Validates `input` with `schema`, then runs `change` with the parsed data. */
export async function mutate<S extends z.ZodType>(
  schema: S,
  input: unknown,
  change: (data: z.output<S>) => Promise<Done>,
  messages: Messages = {},
): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors };
  }
  return run(() => change(parsed.data), messages);
}

/** Runs a change that needs no form input (e.g. delete). */
export async function run(change: () => Promise<Done>, messages: Messages = {}): Promise<ActionResult> {
  try {
    const done = await change();
    refresh();
    return typeof done === "string" ? { ok: true, message: done } : { ok: true, ...done };
  } catch (error) {
    return { ok: false, message: friendlyMessage(error, messages) };
  }
}

function friendlyMessage(error: unknown, messages: Messages): string {
  if (error instanceof AppError) return error.message;
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "P2002") return messages.duplicate ?? "A record with these details already exists.";
  if (code === "P2003") return "This record is linked to other records, so the change was refused.";
  if (code === "P2025") return "This record no longer exists. Refresh the page and try again.";
  console.error("Admin action failed:", error);
  return "Something went wrong while saving. Please try again.";
}

/** "1 assignment" / "3 assignments" ("1 process" / "3 processes" with a plural given). */
export const count = (n: number, noun: string, plural = `${noun}s`) => `${n} ${n === 1 ? noun : plural}`;
