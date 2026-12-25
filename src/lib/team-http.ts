import { ApiError } from "./errors";

/** Convert pure team-helper validation errors into consistent 400 API errors. */
export function asTeamValidation<T>(fn: () => T): T {
  try {
    return fn();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, error instanceof Error ? error.message : "Invalid request");
  }
}
