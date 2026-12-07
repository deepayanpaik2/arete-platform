import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const state = { user: null as null | { id: string }, flags: { is_admin: false, is_editor: false } as Record<string, boolean>, allowed: true };
vi.mock("@/lib/supabase/server", () => ({
  createDb: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    rpc: async (name: string) => ({ data: state.flags[name] ?? null, error: null }),
  }),
}));
vi.mock("@/lib/api/limits", async (orig) => ({ ...(await orig<typeof import("@/lib/api/limits")>()), allow: async () => state.allowed }));
vi.spyOn(console, "log").mockImplementation(() => undefined);
vi.spyOn(console, "error").mockImplementation(() => undefined);

import { route } from "@/lib/api/route";
import { ok } from "@/lib/api/respond";
import { z } from "zod";

const req = (method = "GET", init: { body?: unknown; headers?: Record<string, string>; raw?: string } = {}) =>
  new NextRequest("https://arete.example/api/x", { method, headers: { host: "arete.example", ...(init.headers ?? {}) }, body: init.raw ?? (init.body === undefined ? undefined : JSON.stringify(init.body)) });
const sameOrigin = { origin: "https://arete.example", "content-type": "application/json" };

beforeEach(() => { state.user = null; state.flags = { is_admin: false, is_editor: false }; state.allowed = true; });

describe("route(): access control", () => {
  it("public routes work anonymously and are CDN-cacheable", async () => {
    const r = await route({ cache: "public, s-maxage=60" }, async () => ok({ a: 1 }))(req());
    expect(r.status).toBe(200); expect(r.headers.get("cache-control")).toBe("public, s-maxage=60"); expect(r.headers.get("x-request-id")).toBeTruthy();
  });
  it("signed-in responses are never shared-cached", async () => {
    state.user = { id: "u1" };
    const r = await route({ cache: "public, s-maxage=60" }, async () => ok({}))(req());
    expect(r.headers.get("cache-control")).toBe("private, no-store");
  });
  it("user routes return 401 without a session", async () => {
    const r = await route({ access: "user" }, async () => ok({}))(req());
    expect(r.status).toBe(401); expect((await r.json()).error.code).toBe("unauthorized");
  });
  it("admin routes return 403 for a signed-in non-admin, 200 for an admin (verified by the database)", async () => {
    state.user = { id: "u1" };
    const h = route({ access: "admin" }, async () => ok({ secret: true }));
    expect((await h(req())).status).toBe(403);
    state.flags.is_admin = true;
    expect((await h(req())).status).toBe(200);
  });
  it("editor routes check is_editor, not is_admin", async () => {
    state.user = { id: "u1" }; state.flags.is_admin = true;
    expect((await route({ access: "editor" }, async () => ok({}))(req())).status).toBe(403);
    state.flags.is_editor = true;
    expect((await route({ access: "editor" }, async () => ok({}))(req())).status).toBe(200);
  });
  it("never trusts a role sent by the client", async () => {
    state.user = { id: "u1" };
    const r = await route({ access: "admin" }, async () => ok({}))(req("GET", { headers: { "x-role": "admin", authorization: "Bearer admin" } }));
    expect(r.status).toBe(403);
  });
});
describe("route(): rate limiting", () => {
  it("returns 429 with Retry-After", async () => {
    state.allowed = false;
    const r = await route({}, async () => ok({}))(req());
    expect(r.status).toBe(429); expect(r.headers.get("retry-after")).toBeTruthy();
  });
});
describe("route(): CSRF / origin check", () => {
  const h = route({ access: "user", body: z.object({ a: z.number() }) }, async ({ body }) => ok(body));
  beforeEach(() => { state.user = { id: "u1" }; });
  it("blocks a mutating request with no Origin", async () => expect((await h(req("POST", { body: { a: 1 } }))).status).toBe(403));
  it("blocks a cross-site Origin", async () => expect((await h(req("POST", { body: { a: 1 }, headers: { origin: "https://evil.example" } }))).status).toBe(403));
  it("allows the same origin", async () => expect((await h(req("POST", { body: { a: 1 }, headers: sameOrigin }))).status).toBe(200));
  it("does not require Origin for GET", async () => expect((await route({ access: "user" }, async () => ok({}))(req("GET"))).status).toBe(200));
});
describe("route(): validation and errors", () => {
  beforeEach(() => { state.user = { id: "u1" }; });
  const h = route({ access: "user", body: z.object({ n: z.number().int().min(1) }) }, async ({ body }) => ok(body));
  it("422 with field paths for bad input", async () => {
    const r = await h(req("POST", { body: { n: "x" }, headers: sameOrigin })); const j = await r.json();
    expect(r.status).toBe(422); expect(j.error.code).toBe("validation_failed"); expect(j.error.details[0].path).toBe("n");
  });
  it("400 for malformed JSON", async () => expect((await h(req("POST", { raw: "{nope", headers: sameOrigin }))).status).toBe(400));
  it("413 for oversized bodies", async () => expect((await h(req("POST", { body: { n: 1 }, headers: { ...sameOrigin, "content-length": "5000000" } }))).status).toBe(413));
  it("maps permission errors to 403 without leaking details", async () => {
    const r = await route({}, async () => { throw { code: "42501", message: "permission denied for table secret_stuff" }; })(req());
    const t = await r.text(); expect(r.status).toBe(403); expect(t).not.toMatch(/secret_stuff/);
  });
  it("hides unexpected errors behind a generic 500", async () => {
    const r = await route({}, async () => { throw new Error("connection string postgres://user:pw@host"); })(req());
    const t = await r.text(); expect(r.status).toBe(500); expect(t).not.toMatch(/postgres:\/\//); expect(t).toMatch(/requestId/);
  });
  it("surfaces our own business-rule messages as 400", async () => {
    const r = await route({}, async () => { throw { code: "P0001", message: "a lesson needs at least one reference before it can be published" }; })(req());
    expect(r.status).toBe(400); expect((await r.json()).error.message).toMatch(/reference/);
  });
});
