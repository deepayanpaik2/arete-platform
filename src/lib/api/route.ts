import "server-only";
import { type NextRequest } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { ZodError, type ZodType } from "zod";
import { createDb } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { log } from "@/lib/logger";
import { ApiError, badRequest, forbidden, isDbError, mapDbError, unauthorized } from "@/lib/errors";
import { allow, LIMITS, type Limit } from "./limits";

export type Access = "public" | "user" | "editor" | "admin";
type Segment = { params: Promise<Record<string, string>> };

export interface Ctx<B, Q, P> {
  req: NextRequest; requestId: string; ip: string;
  user: User | null; db: SupabaseClient; body: B; query: Q; params: P;
}
export interface Opts<B, Q, P> {
  access?: Access;
  limit?: Limit;
  body?: ZodType<B>; query?: ZodType<Q>; params?: ZodType<P>;
  /** Cache-Control for anonymous GET responses only. Signed-in responses are never shared-cached. */
  cache?: string;
  maxBodyBytes?: number;
}

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function clientIp(req: Request) {
  return (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown").trim();
}

/** CSRF defence for cookie sessions: a browser always sends Origin on state-changing requests. */
export function assertSameOrigin(req: Request) {
  if (!MUTATING.has(req.method)) return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin) throw forbidden("Missing Origin header.");
  let o: URL;
  try { o = new URL(origin); } catch { throw forbidden("Bad Origin header."); }
  const app = new URL(publicEnv().NEXT_PUBLIC_APP_URL);
  if (o.host !== host && o.origin !== app.origin) throw forbidden("Cross-site request blocked.");
}

function fromZod(e: ZodError) {
  return new ApiError(422, "validation_failed", "Some fields are not valid.",
    e.issues.map((i) => ({ path: i.path.join("."), message: i.message })));
}

export function route<B = undefined, Q = undefined, P = Record<string, string>>(
  opts: Opts<B, Q, P>, handler: (c: Ctx<B, Q, P>) => Promise<Response>,
) {
  const access = opts.access ?? "public";
  return async (req: NextRequest, seg?: Segment): Promise<Response> => {
    const requestId = crypto.randomUUID();
    const started = Date.now();
    const ip = clientIp(req);
    let userId: string | undefined;
    let status = 500;
    const finish = (res: Response, user: User | null) => {
      status = res.status;
      res.headers.set("x-request-id", requestId);
      if (!res.headers.has("Cache-Control")) {
        res.headers.set("Cache-Control", opts.cache && !user && req.method === "GET" ? opts.cache : "private, no-store");
      }
      return res;
    };
    let user: User | null = null;
    try {
      assertSameOrigin(req);
      const db = await createDb();
      const { data } = await db.auth.getUser();
      user = data.user ?? null; userId = user?.id;

      if (access !== "public" && !user) throw unauthorized();
      if (access === "admin" || access === "editor") {
        const { data: isOk, error } = await db.rpc(access === "admin" ? "is_admin" : "is_editor");
        if (error) throw error;
        if (isOk !== true) throw forbidden();
      }
      const limit = opts.limit ?? (MUTATING.has(req.method) ? LIMITS.write : LIMITS.read);
      if (!(await allow(limit, user?.id ?? ip))) {
        const res = Response.json({ error: { code: "rate_limited", message: "Too many requests. Please slow down.", requestId } }, { status: 429 });
        res.headers.set("Retry-After", String(limit.windowSeconds));
        return finish(res, user);
      }

      let body: unknown;
      if (opts.body) {
        const len = Number(req.headers.get("content-length") ?? 0);
        if (len > (opts.maxBodyBytes ?? 1_000_000)) throw new ApiError(413, "too_large", "Request body is too large.");
        let raw: unknown;
        try { raw = await req.json(); } catch { throw badRequest("Request body must be valid JSON."); }
        body = opts.body.parse(raw);
      }
      const query = opts.query ? opts.query.parse(Object.fromEntries(req.nextUrl.searchParams)) : undefined;
      const params = opts.params ? opts.params.parse(seg ? await seg.params : {}) : undefined;

      const res = await handler({ req, requestId, ip, user, db, body: body as B, query: query as Q, params: params as P });
      return finish(res, user);
    } catch (e) {
      let err: ApiError;
      if (e instanceof ApiError) err = e;
      else if (e instanceof ZodError) err = fromZod(e);
      else if (isDbError(e)) err = mapDbError(e);
      else err = new ApiError(500, "internal", "Something went wrong. Please try again.");
      if (err.status >= 500) log("error", "request failed", { requestId, path: req.nextUrl.pathname, error: e instanceof Error ? e.message : String(e) });
      const res = Response.json({ error: { code: err.code, message: err.message, details: err.details, requestId } }, { status: err.status });
      return finish(res, user);
    } finally {
      log("info", "request", { requestId, method: req.method, path: req.nextUrl.pathname, status, ms: Date.now() - started, userId });
    }
  };
}
