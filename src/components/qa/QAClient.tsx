"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  HelpCircle,
  MessageSquare,
  Plus,
  Search,
} from "lucide-react";
import { apiFetch, ClientApiError } from "@/lib/api-client";

export interface QuestionSummary {
  id: string;
  title: string;
  body: string | null;
  accepted_answer_id: string | null;
  created_at: string;
  author_id: string;
  answerCount: number;
  author: { username: string; display_name: string | null; avatar_url: string | null } | null;
}

interface QAClientProps {
  initialQuestions: QuestionSummary[];
  initialHasMore: boolean;
  initialSort: "new" | "unanswered";
  communities: Array<{ slug: string; name: string }>;
  viewerId: string | null;
}

export function QAClient({
  initialQuestions,
  initialHasMore,
  initialSort,
  communities,
  viewerId,
}: QAClientProps) {
  const router = useRouter();
  const [questions, setQuestions] = useState<QuestionSummary[]>(initialQuestions);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [sort, setSort] = useState<"new" | "unanswered">(initialSort);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [filterText, setFilterText] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Ask modal / panel
  const [askOpen, setAskOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [communitySlug, setCommunitySlug] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function loadQuestions(nextSort: "new" | "unanswered", nextPage: number, append: boolean) {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await apiFetch<
        Array<{
          id: string;
          title: string;
          body: string | null;
          accepted_answer_id: string | null;
          created_at: string;
          author_id: string;
          answers: Array<{ count: number }>;
          author: { username: string; display_name: string | null; avatar_url: string | null } | null;
        }>
      >(`/api/questions?sort=${nextSort}&page=${nextPage}`);

      const mapped: QuestionSummary[] = res.data.map((q) => ({
        id: q.id,
        title: q.title,
        body: q.body,
        accepted_answer_id: q.accepted_answer_id,
        created_at: q.created_at,
        author_id: q.author_id,
        answerCount: q.answers?.[0]?.count ?? 0,
        author: q.author,
      }));
      setQuestions((prev) => (append ? [...prev, ...mapped] : mapped));
      setHasMore(Boolean(res.meta?.hasMore));
      setPage(nextPage);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not load questions.",
      });
    } finally {
      setLoading(false);
    }
  }

  function handleSortChange(nextSort: "new" | "unanswered") {
    setSort(nextSort);
    router.replace(nextSort === "new" ? "/qa" : `/qa?sort=${nextSort}`, { scroll: false });
    void loadQuestions(nextSort, 1, false);
  }

  async function handleAskSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent("/qa")}`);
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ id: string }>("/api/questions", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim() || undefined,
          communitySlug: communitySlug || undefined,
        }),
      });
      setTitle("");
      setBody("");
      setAskOpen(false);
      router.push(`/qa/${res.data.id}`);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not submit question.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const filtered = filterText.trim()
    ? questions.filter(
        (q) =>
          q.title.toLowerCase().includes(filterText.toLowerCase()) ||
          (q.body ?? "").toLowerCase().includes(filterText.toLowerCase())
      )
    : questions;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-col gap-5 border-b pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
            Clarification &amp; Verification
          </p>
          <h1 className="font-display mt-2 text-3xl text-[var(--fg-primary)] sm:text-4xl">
            Questions &amp; Answers Desk
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--fg-secondary)]">
            Ask focused questions on philosophy, finance, civics, science, health, or craft—and evaluate peer-voted, accepted answers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!viewerId) {
              router.push(`/login?next=${encodeURIComponent("/qa")}`);
              return;
            }
            setAskOpen((o) => !o);
          }}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)] transition hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          {askOpen ? "Close Question Form" : "Ask a Question"}
        </button>
      </div>

      {feedback && (
        <div
          className={`mb-6 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "ok"
              ? "border-[var(--accent-viridian)]/40 bg-[var(--accent-viridian)]/10 text-[var(--accent-viridian)]"
              : "border-[var(--accent-crimson)]/40 bg-[var(--accent-crimson)]/10 text-[var(--accent-crimson)]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {askOpen && (
        <form onSubmit={handleAskSubmit} className="arete-card mb-8 rounded-2xl p-6">
          <h2 className="font-display text-xl text-[var(--fg-primary)]">Pose a Clear Question</h2>
          <p className="mt-1 text-xs text-[var(--fg-muted)]">
            State what you already understand and the exact point of confusion.
          </p>

          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                Question Title
              </label>
              <input
                type="text"
                required
                minLength={8}
                maxLength={220}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., How does the First Amendment of the Indian Constitution differ from the Basic Structure doctrine?"
                className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                Additional Details (Optional)
              </label>
              <textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Share background context, numbers, or sources..."
                className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm"
              />
            </div>

            {communities.length > 0 && (
              <div>
                <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                  Related Room (Optional)
                </label>
                <select
                  value={communitySlug}
                  onChange={(e) => setCommunitySlug(e.target.value)}
                  className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-sm sm:max-w-xs"
                >
                  <option value="">General Q&amp;A</option>
                  {communities.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      c/{c.slug} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAskOpen(false)}
                className="rounded-lg border px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Publish Question"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter & Sort Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-[var(--bg-surface)] p-3">
        <div className="flex items-center gap-2">
          {(
            [
              { id: "new", label: "Recent Questions" },
              { id: "unanswered", label: "Needs Answer" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSortChange(t.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                sort === t.id
                  ? "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                  : "text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fg-muted)]" />
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter loaded questions..."
            className="w-full rounded-lg border bg-[var(--bg-elevated)] py-1.5 pl-8 pr-3 text-xs"
          />
        </div>
      </div>

      {loading && questions.length === 0 ? (
        <div className="rounded-2xl border bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--fg-muted)]">
          Loading questions...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border bg-[var(--bg-surface)] p-10 text-center">
          <HelpCircle className="mx-auto h-8 w-8 text-[var(--fg-muted)]" />
          <p className="font-display mt-3 text-xl text-[var(--fg-primary)]">
            No matching questions found
          </p>
          <p className="mt-1 text-sm text-[var(--fg-secondary)]">
            Open the floor by asking a well-framed question above.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((q) => (
            <Link
              key={q.id}
              href={`/qa/${q.id}`}
              className="arete-card block rounded-2xl p-5 sm:p-6"
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--fg-muted)]">
                    {q.accepted_answer_id ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-viridian)]/15 px-2 py-0.5 font-semibold text-[var(--accent-viridian)]">
                        <CheckCircle2 className="h-3 w-3" /> Resolved
                      </span>
                    ) : (
                      <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5">Open</span>
                    )}
                    <span>•</span>
                    <span>@{q.author?.username ?? "member"}</span>
                    <span>•</span>
                    <time dateTime={q.created_at}>
                      {new Date(q.created_at).toLocaleDateString()}
                    </time>
                  </div>
                  <h2 className="font-display mt-2 text-xl text-[var(--fg-primary)]">
                    {q.title}
                  </h2>
                  {q.body && (
                    <p className="mt-1.5 line-clamp-2 text-sm text-[var(--fg-secondary)]">
                      {q.body}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2 self-start rounded-xl border bg-[var(--bg-elevated)] px-3.5 py-2 font-mono text-xs text-[var(--fg-primary)]">
                  <MessageSquare className="h-4 w-4 text-[var(--accent-bronze)]" />
                  <span>{q.answerCount}</span>
                  <span className="text-[var(--fg-muted)]">
                    {q.answerCount === 1 ? "answer" : "answers"}
                  </span>
                </div>
              </div>
            </Link>
          ))}

          {hasMore && (
            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loading}
                onClick={() => loadQuestions(sort, page + 1, true)}
                className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-2.5 text-xs font-semibold text-[var(--fg-primary)]"
              >
                {loading ? "Loading..." : "Load More Questions"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
