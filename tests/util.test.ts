import { describe, it, expect } from "vitest";
import { safeNextPath, parseCsv, csvToCurriculum, slugify } from "@/lib/util";
import { finishPage, rangeFor, pageQuery } from "@/lib/pagination";
import { redact } from "@/lib/logger";
import { mapDbError } from "@/lib/errors";
import { serverEnv } from "@/lib/env";

describe("safeNextPath (open-redirect protection)", () => {
  it("allows same-site paths", () => expect(safeNextPath("/lessons/abc?x=1#h")).toBe("/lessons/abc?x=1#h"));
  it.each(["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "", null, undefined])("rejects %s", (v) => expect(safeNextPath(v as string)).toBe("/dashboard"));
});
describe("csv", () => {
  it("parses quotes, commas and CRLF", () => expect(parseCsv('a,"b,c","d ""q"""\r\n1,2,3\r\n')).toEqual([["a", "b,c", 'd "q"'], ["1", "2", "3"]]));
  it("groups rows into categories > subjects > topics", () => {
    const r = csvToCurriculum("category_code,category_name,subject,topic,difficulty\nA,Alpha,Sub1,T1,beginner\nA,Alpha,Sub1,T2,\nA,Alpha,Sub2,,\n");
    expect(r.categories).toHaveLength(1);
    expect(r.categories[0].subjects.map((s) => s.name)).toEqual(["Sub1", "Sub2"]);
    expect(r.categories[0].subjects[0].topics).toHaveLength(2);
  });
  it("rejects a CSV missing required columns", () => expect(() => csvToCurriculum("a,b\n1,2")).toThrow(/needs columns/));
});
describe("slugify", () => it("normalises", () => { expect(slugify("Medicine & Human Body")).toBe("medicine-and-human-body"); expect(slugify("UX/UI Design")).toBe("ux-ui-design"); }));
describe("pagination", () => {
  it("defaults and caps pageSize", () => { expect(pageQuery.parse({}).pageSize).toBe(20); expect(() => pageQuery.parse({ pageSize: "500" })).toThrow(); });
  it("detects hasMore from the extra row", () => {
    const q = pageQuery.parse({ page: "2", pageSize: "2" });
    expect(rangeFor(q)).toEqual({ from: 2, to: 4 });
    expect(finishPage([1, 2, 3], q)).toEqual({ items: [1, 2], meta: { page: 2, pageSize: 2, hasMore: true } });
    expect(finishPage([1], q).meta.hasMore).toBe(false);
  });
});
describe("logger redaction", () => it("hides secrets recursively", () => {
  const r = redact({ authorization: "Bearer x", nested: { SUPABASE_SERVICE_ROLE_KEY: "k", ok: 1 }, list: [{ password: "p" }] }) as any;
  expect(r.authorization).toBe("[redacted]"); expect(r.nested.SUPABASE_SERVICE_ROLE_KEY).toBe("[redacted]"); expect(r.nested.ok).toBe(1); expect(r.list[0].password).toBe("[redacted]");
}));
describe("mapDbError", () => {
  it("maps known codes", () => { expect(mapDbError({ code: "42501" }).status).toBe(403); expect(mapDbError({ code: "23505" }).status).toBe(409); expect(mapDbError({ code: "PGRST116" }).status).toBe(404); });
  it("passes our own business messages, hides unknown internals", () => {
    expect(mapDbError({ code: "P0001", message: "a lesson needs at least one reference before it can be published" }).message).toMatch(/reference/);
    const e = mapDbError({ code: "XX000", message: "relation secret_table does not exist" }); expect(e.status).toBe(500); expect(e.message).not.toMatch(/secret_table/);
  });
});
describe("serverEnv", () => it("errors without leaking values", () => {
  const old = process.env.SUPABASE_SERVICE_ROLE_KEY; process.env.SUPABASE_SERVICE_ROLE_KEY = "short";
  try { serverEnv(); throw new Error("should have thrown"); } catch (e) { expect(String(e)).toMatch(/SUPABASE_SERVICE_ROLE_KEY/); expect(String(e)).not.toMatch(/short/); }
  finally { process.env.SUPABASE_SERVICE_ROLE_KEY = old; }
}));
