export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}
export const badRequest = (m: string, d?: unknown) => new ApiError(400, "bad_request", m, d);
export const unauthorized = (m = "Please sign in.") => new ApiError(401, "unauthorized", m);
export const forbidden = (m = "You don't have permission to do that.") => new ApiError(403, "forbidden", m);
export const notFound = (m = "Not found.") => new ApiError(404, "not_found", m);
export const conflict = (m: string) => new ApiError(409, "conflict", m);

type DbErr = { code?: string; message?: string };

/** Maps Postgres / PostgREST errors to safe client errors. Unknown errors never leak internals. */
export function mapDbError(e: DbErr): ApiError {
  const msg = e.message ?? "";
  switch (e.code) {
    case "42501": return forbidden();
    case "23505": return conflict("That already exists.");
    case "23503": return conflict("A related record is missing or still in use.");
    case "23514": case "22P02": case "22001": case "23502": return badRequest("Some of the values are not valid.");
    case "PGRST116": return notFound();
    case "P0001":
      if (msg === "not allowed") return forbidden();
      if (msg === "authentication required") return unauthorized();
      return badRequest(msg); // our own business-rule messages from triggers and functions
    default: return new ApiError(500, "internal", "Something went wrong. Please try again.");
  }
}
export const isDbError = (e: unknown): e is DbErr =>
  typeof e === "object" && e !== null && "code" in e && "message" in e && !(e instanceof ApiError);
