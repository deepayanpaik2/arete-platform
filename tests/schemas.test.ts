import { describe, it, expect } from "vitest";
import { ZodError } from "zod";
import * as S from "@/lib/api/schemas";
import { parseCreate, parsePatch } from "@/lib/api/entities";

const U = "11111111-1111-4111-8111-111111111111";
describe("input schemas", () => {
  it("vote value must be -1, 0 or 1", () => { expect(S.voteBody.safeParse({ target: "post", id: U, value: 2 }).success).toBe(false); expect(S.voteBody.safeParse({ target: "post", id: U, value: 0 }).success).toBe(true); });
  it("link posts require a url, and only http(s)", () => {
    expect(S.postCreate.safeParse({ communitySlug: "science", kind: "link", title: "Hello there" }).success).toBe(false);
    expect(S.postCreate.safeParse({ communitySlug: "science", kind: "link", title: "Hello there", url: "javascript:alert(1)" }).success).toBe(false);
    expect(S.postCreate.safeParse({ communitySlug: "science", kind: "link", title: "Hello there", url: "https://example.org" }).success).toBe(true);
  });
  it("profile patch is strict: cannot smuggle plan or id", () => {
    expect(S.profilePatch.safeParse({ plan: "pro" }).success).toBe(false);
    expect(S.profilePatch.safeParse({ id: U }).success).toBe(false);
    expect(S.profilePatch.safeParse({ bio: "hi" }).success).toBe(true);
  });
  it("username format enforced", () => expect(S.profilePatch.safeParse({ username: "Bad Name!" }).success).toBe(false));
  it("quiz needs exactly one correct option", () => {
    const q = (opts: { text: string; correct: boolean }[]) => S.quizCreate.safeParse({ lessonId: U, title: "t", questions: [{ prompt: "p", options: opts }] }).success;
    expect(q([{ text: "a", correct: true }, { text: "b", correct: true }])).toBe(false);
    expect(q([{ text: "a", correct: false }, { text: "b", correct: false }])).toBe(false);
    expect(q([{ text: "a", correct: true }, { text: "b", correct: false }])).toBe(true);
  });
  it("search query trimmed and capped", () => { expect(S.searchQuery.safeParse({ q: "   " }).success).toBe(false); expect(S.searchQuery.parse({ q: "a,b", types: "lesson,topic" }).types).toEqual(["lesson", "topic"]); });
});
describe("admin content entities (mass-assignment protection)", () => {
  it("rejects injected server-owned fields on create", () => {
    expect(() => parseCreate("lesson", { topic_id: U, title: "T", author_id: U }, U)).toThrow(ZodError);
    expect(() => parseCreate("topic", { subject_id: U, title: "T", status: "published", score: 5 }, U)).toThrow(ZodError);
  });
  it("derives slug and sets creator from the session, not the client", () => {
    const { row } = parseCreate("lesson", { topic_id: U, title: "What Is a Preamble?" }, "22222222-2222-4222-8222-222222222222");
    expect(row.slug).toBe("what-is-a-preamble"); expect(row.author_id).toBe("22222222-2222-4222-8222-222222222222");
  });
  it("patch cannot re-parent a record", () => { expect(() => parsePatch("lesson", { topic_id: U }, U)).toThrow(ZodError); });
  it("patch stamps the editor and rejects empty updates", () => {
    expect(parsePatch("lesson", { title: "New" }, U).patch.editor_id).toBe(U);
    expect(() => parsePatch("lesson", {}, U)).toThrow(ZodError);
  });
  it("category code format", () => expect(() => parseCreate("category", { code: "abc1", name: "X" }, U)).toThrow(ZodError));
  it("current affairs sources must be http(s) urls", () => expect(() => parseCreate("current_affairs", { title: "t", summary: "s", published_on: "2026-01-01", sources: [{ title: "x", url: "ftp://x" }] }, U)).toThrow(ZodError));
});
