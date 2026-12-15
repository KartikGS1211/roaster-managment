// Errors that carry an HTTP status, so route handlers can turn them into clear JSON responses.

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (message: string) => new AppError(404, "NOT_FOUND", message);
export const conflict = (code: string, message: string, details?: unknown) => new AppError(409, code, message, details);
/** The request was fine but the stored data cannot be used (e.g. invalid coverage rules, missing settings). */
export const invalidData = (message: string) => new AppError(422, "INVALID_DATA", message);

/**
 * Runs one of the pure scheduler/validator functions. They only throw on invalid input data
 * (e.g. two coverage rules for the same date), so their errors are reported as 422 with the message.
 */
export function runPure<T>(fn: () => T): T {
  try {
    return fn();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw invalidData(error instanceof Error ? error.message : String(error));
  }
}
