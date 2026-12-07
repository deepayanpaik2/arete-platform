"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowBigDown,
  ArrowBigUp,
  ArrowLeft,
  Bell,
  BellOff,
  CheckCircle2,
  Flag,
} from "lucide-react";
import { apiFetch, ClientApiError } from "@/lib/api-client";
import { createBrowserDb } from "@/lib/supabase/browser";

export interface QuestionDetailData {
  id: string;
  title: string;
  body: string | null;
  accepted_answer_id: string | null;
  created_at: string;
  author_id: string;
  author: { username: string; display_name: string | null; avatar_url: string | null } | null;
}

export interface AnswerItem {
  id: string;
  body: string;
  score: number;
  status: string;
  created_at: string;
  author_id: string;
  author: { username: string; display_name: string | null; avatar_url: string | null } | null;
  myVote: -1 | 0 | 1;
}

interface QuestionDetailClientProps {
  initialQuestion: QuestionDetailData;
  initialAnswers: AnswerItem[];
  initialFollowing: boolean;
  viewerId: string | null;
  hasSupabaseEnv: boolean;
}

export function QuestionDetailClient({
  initialQuestion,
  initialAnswers,
  initialFollowing,
  viewerId,
  hasSupabaseEnv,
}: QuestionDetailClientProps) {
  const router = useRouter();
  const [question, setQuestion] = useState(initialQuestion);
  const [answers, setAnswers] = useState(initialAnswers);
  const [following, setFollowing] = useState(initialFollowing);
  const [answerBody, setAnswerBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [reportingAnswerId, setReportingAnswerId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("misinformation");
  const [reportDetails, setReportDetails] = useState("");

  useEffect(() => {
    if (!hasSupabaseEnv) return;
    let cancelled = false;
    try {
      const db = createBrowserDb();
      const channel = db
        .channel(`arete-qa-${question.id}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "answers", filter: `question_id=eq.${question.id}` },
          async () => {
            if (cancelled) return;
            try {
              const res = await apiFetch<{
                question: QuestionDetailData;
                answers: AnswerItem[];
                following: boolean;
              }>(`/api/questions/${question.id}`);
              if (!cancelled) {
                setQuestion(res.data.question);
                setAnswers(res.data.answers);
              }
            } catch {
              // ignore transient error
            }
          }
        )
        .subscribe();
      return () => {
        cancelled = true;
        void db.removeChannel(channel);
      };
    } catch {
      return undefined;
    }
  }, [hasSupabaseEnv, question.id]);

  async function toggleFollow() {
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent(`/qa/${question.id}`)}`);
      return;
    }
    const next = !following;
    setFollowing(next);
    try {
      if (next) {
        await apiFetch(`/api/questions/${question.id}/follow`, { method: "PUT" });
      } else {
        await apiFetch(`/api/questions/${question.id}/follow`, { method: "DELETE" });
      }
    } catch {
      setFollowing(!next);
    }
  }

  async function handleAnswerVote(answerId: string, clicked: -1 | 1) {
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent(`/qa/${question.id}`)}`);
      return;
    }
    const cur = answers.find((a) => a.id === answerId);
    if (!cur) return;
    const prevVote = cur.myVote;
    const prevScore = cur.score;
    const nextVote: -1 | 0 | 1 = prevVote === clicked ? 0 : clicked;
    setAnswers((prev) =>
      prev.map((a) =>
        a.id === answerId ? { ...a, myVote: nextVote, score: prevScore + (nextVote - prevVote) } : a
      )
    );
    try {
      const res = await apiFetch<{ score: number; myVote: -1 | 0 | 1 }>("/api/votes", {
        method: "PUT",
        body: JSON.stringify({ target: "answer", id: answerId, value: nextVote }),
      });
      setAnswers((prev) =>
        prev.map((a) =>
          a.id === answerId ? { ...a, score: res.data.score, myVote: res.data.myVote } : a
        )
      );
    } catch {
      setAnswers((prev) =>
        prev.map((a) => (a.id === answerId ? { ...a, myVote: prevVote, score: prevScore } : a))
      );
    }
  }

  async function handleAcceptAnswer(answerId: string) {
    try {
      await apiFetch(`/api/answers/${answerId}/accept`, { method: "POST" });
      setQuestion((q) => ({ ...q, accepted_answer_id: answerId }));
      setFeedback({ type: "ok", text: "Accepted answer marked." });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not accept answer.",
      });
    }
  }

  async function handleSubmitAnswer(e: React.FormEvent) {
    e.preventDefault();
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent(`/qa/${question.id}`)}`);
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      await apiFetch(`/api/questions/${question.id}/answers`, {
        method: "POST",
        body: JSON.stringify({ body: answerBody.trim() }),
      });
      setAnswerBody("");
      const refreshed = await apiFetch<{
        question: QuestionDetailData;
        answers: AnswerItem[];
        following: boolean;
      }>(`/api/questions/${question.id}`);
      setQuestion(refreshed.data.question);
      setAnswers(refreshed.data.answers);
      setFeedback({ type: "ok", text: "Answer published." });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not publish answer.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reportingAnswerId) return;
    try {
      await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          target: "answer",
          id: reportingAnswerId,
          reason: reportReason,
          details: reportDetails.trim() || undefined,
        }),
      });
      setReportingAnswerId(null);
      setReportDetails("");
      setFeedback({ type: "ok", text: "Report submitted." });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not submit report.",
      });
    }
  }

  const sortedAnswers = [...answers].sort((a, b) => {
    if (a.id === question.accepted_answer_id) return -1;
    if (b.id === question.accepted_answer_id) return 1;
    return b.score - a.score;
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link
          href="/qa"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Q&amp;A Desk
        </Link>
        <button
          type="button"
          onClick={toggleFollow}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-medium transition ${
            following
              ? "border-[var(--accent-bronze)] bg-[var(--accent-bronze-soft)] text-[var(--accent-bronze)]"
              : "bg-[var(--bg-surface)] text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
          }`}
        >
          {following ? <BellOff className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
          {following ? "Following Question" : "Follow Question"}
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

      {/* Question Card */}
      <section className="arete-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--fg-muted)]">
          {question.accepted_answer_id ? (
            <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-viridian)]/15 px-2.5 py-0.5 font-semibold text-[var(--accent-viridian)]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Accepted Answer Selected
            </span>
          ) : (
            <span className="rounded bg-[var(--bg-muted)] px-2.5 py-0.5">Open Inquiry</span>
          )}
          <span>•</span>
          {question.author?.username ? (
            <Link href={`/profile/${question.author.username}`} className="hover:underline">
              Asked by @{question.author.username}
            </Link>
          ) : (
            <span>Member</span>
          )}
          <span>•</span>
          <time dateTime={question.created_at}>
            {new Date(question.created_at).toLocaleDateString()}
          </time>
        </div>

        <h1 className="font-display mt-3 text-2xl text-[var(--fg-primary)] sm:text-3xl">
          {question.title}
        </h1>
        {question.body && (
          <div className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[var(--fg-secondary)]">
            {question.body}
          </div>
        )}
      </section>

      {/* Answers List */}
      <section className="mt-8 space-y-4">
        <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--fg-muted)]">
          Submitted Answers ({sortedAnswers.length})
        </h2>

        {sortedAnswers.length === 0 ? (
          <div className="rounded-2xl border bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--fg-muted)]">
            No answers yet. Offer a clear, evidence-grounded explanation below.
          </div>
        ) : (
          sortedAnswers.map((ans) => {
            const isAccepted = question.accepted_answer_id === ans.id;
            return (
              <div
                key={ans.id}
                className={`arete-card rounded-2xl p-5 sm:p-6 ${
                  isAccepted ? "ring-2 ring-[var(--accent-viridian)]/50" : ""
                }`}
              >
                <div className="flex gap-4">
                  <div className="flex flex-col items-center gap-1">
                    <button
                      type="button"
                      aria-label="Upvote answer"
                      onClick={() => handleAnswerVote(ans.id, 1)}
                      className={`rounded p-1 ${
                        ans.myVote === 1
                          ? "bg-[var(--accent-bronze-soft)] text-[var(--accent-bronze)]"
                          : "text-[var(--fg-muted)] hover:bg-[var(--bg-muted)]"
                      }`}
                    >
                      <ArrowBigUp className="h-5 w-5" />
                    </button>
                    <span className="font-mono text-xs font-semibold">{ans.score}</span>
                    <button
                      type="button"
                      aria-label="Downvote answer"
                      onClick={() => handleAnswerVote(ans.id, -1)}
                      className={`rounded p-1 ${
                        ans.myVote === -1
                          ? "bg-[var(--accent-crimson)]/15 text-[var(--accent-crimson)]"
                          : "text-[var(--fg-muted)] hover:bg-[var(--bg-muted)]"
                      }`}
                    >
                      <ArrowBigDown className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono text-xs text-[var(--fg-muted)]">
                        {ans.author?.username ? (
                          <Link
                            href={`/profile/${ans.author.username}`}
                            className="font-semibold text-[var(--fg-primary)] hover:underline"
                          >
                            @{ans.author.username}
                          </Link>
                        ) : (
                          <span>Member</span>
                        )}
                        <span>•</span>
                        <time dateTime={ans.created_at}>
                          {new Date(ans.created_at).toLocaleString()}
                        </time>
                      </div>

                      {isAccepted ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-viridian)]/15 px-3 py-1 font-mono text-[11px] font-semibold text-[var(--accent-viridian)]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Accepted Answer
                        </span>
                      ) : viewerId === question.author_id ? (
                        <button
                          type="button"
                          onClick={() => handleAcceptAnswer(ans.id)}
                          className="rounded-lg border border-[var(--accent-viridian)]/40 px-3 py-1 font-mono text-[11px] font-medium text-[var(--accent-viridian)] hover:bg-[var(--accent-viridian)]/10"
                        >
                          Accept Answer
                        </button>
                      ) : null}
                    </div>

                    <div className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[var(--fg-secondary)]">
                      {ans.body}
                    </div>

                    <div className="mt-4 flex items-center gap-4 text-xs text-[var(--fg-muted)]">
                      <button
                        type="button"
                        onClick={() =>
                          setReportingAnswerId((cur) => (cur === ans.id ? null : ans.id))
                        }
                        className="inline-flex items-center gap-1 hover:text-[var(--accent-crimson)]"
                      >
                        <Flag className="h-3.5 w-3.5" /> Report
                      </button>
                    </div>

                    {reportingAnswerId === ans.id && (
                      <form
                        onSubmit={handleReportSubmit}
                        className="mt-3 flex flex-wrap gap-2 rounded-xl border bg-[var(--bg-elevated)] p-3 text-xs"
                      >
                        <select
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                          className="rounded border bg-[var(--bg-surface)] px-2 py-1"
                        >
                          <option value="misinformation">Factual inaccuracy</option>
                          <option value="spam">Spam</option>
                          <option value="harassment">Harassment</option>
                          <option value="other">Other</option>
                        </select>
                        <input
                          type="text"
                          value={reportDetails}
                          onChange={(e) => setReportDetails(e.target.value)}
                          placeholder="Reason details..."
                          className="flex-1 rounded border bg-[var(--bg-surface)] px-2 py-1"
                        />
                        <button
                          type="submit"
                          className="rounded bg-[var(--accent-crimson)] px-3 py-1 font-semibold text-white"
                        >
                          Submit
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Answer Form */}
      <form onSubmit={handleSubmitAnswer} className="mt-8 rounded-2xl border bg-[var(--bg-surface)] p-6">
        <label className="mb-2 block font-mono text-xs uppercase tracking-[0.16em] text-[var(--fg-muted)]">
          Your Answer
        </label>
        {viewerId ? (
          <>
            <textarea
              rows={5}
              required
              minLength={12}
              value={answerBody}
              onChange={(e) => setAnswerBody(e.target.value)}
              placeholder="Explain the reasoning step-by-step and cite sources or trade-offs where helpful..."
              className="w-full rounded-xl border bg-[var(--bg-elevated)] p-3.5 text-sm"
            />
            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Publish Answer"}
              </button>
            </div>
          </>
        ) : (
          <p className="text-sm text-[var(--fg-secondary)]">
            <Link
              href={`/login?next=${encodeURIComponent(`/qa/${question.id}`)}`}
              className="font-semibold text-[var(--accent-bronze)] underline"
            >
              Sign in
            </Link>{" "}
            to submit an answer or vote.
          </p>
        )}
      </form>
    </div>
  );
}
