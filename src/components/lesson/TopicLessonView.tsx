"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileEdit,
  Film,
  HelpCircle,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import {
  formatViewCount,
  parseYouTubeEmbedUrl,
  type YouTubeLecture,
} from "@/lib/youtube-utils";

export interface LessonFull {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  difficulty: "beginner" | "intermediate" | "advanced";
  body: Record<string, unknown>;
  reading_minutes: number | null;
  jurisdiction: string | null;
  is_time_sensitive: boolean;
  original_published_on: string | null;
  last_verified_on: string | null;
  review_status: "unreviewed" | "in_review" | "verified";
  ai_assisted: boolean;
  version: number;
  published_at: string | null;
  references: Array<{
    id: string;
    citation: string;
    url: string | null;
    source_type: string;
    accessed_on: string | null;
  }>;
  resources: Array<{
    id: string;
    kind: string;
    title: string;
    url: string | null;
    creator: string | null;
  }>;
  quizzes: Array<{
    id: string;
    title: string;
    pass_mark: number;
    status: string;
    questions: Array<{
      id: string;
      prompt: string;
      position: number;
      options: Array<{ id: string; option_text: string; position: number }>;
    }>;
  }>;
}

export interface TopicData {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  difficulty: "beginner" | "intermediate" | "advanced";
  subject: {
    id: string;
    slug: string;
    name: string;
    category: { id: string; code: string; slug: string; name: string } | null;
  } | null;
}

function asString(val: unknown): string | null {
  return typeof val === "string" && val.trim().length > 0 ? val : null;
}

function asList(val: unknown): Array<Record<string, string> | string> {
  if (!Array.isArray(val)) return [];
  return val as Array<Record<string, string> | string>;
}

export function TopicLessonView({
  topic,
  lessons,
  media,
  related,
  initialLessonId,
  initialBookmarked = false,
  initialProgressStatus = null,
  youtubeLectures = [],
}: {
  topic: TopicData;
  lessons: LessonFull[];
  media: Array<{ id: string; kind: string; title: string; url: string | null; creator: string | null; note: string | null }>;
  related: Array<{ id: string; slug: string; title: string }>;
  initialLessonId?: string;
  initialBookmarked?: boolean;
  initialProgressStatus?: string | null;
  youtubeLectures?: YouTubeLecture[];
}) {
  const initialLesson =
    (initialLessonId ? lessons.find((l) => l.id === initialLessonId) : null) ?? lessons[0] ?? null;

  const [selectedLevel, setSelectedLevel] = useState<"beginner" | "intermediate" | "advanced">(
    initialLesson?.difficulty ?? topic.difficulty ?? "beginner"
  );
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [completed, setCompleted] = useState(initialProgressStatus === "completed");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [activeEmbed, setActiveEmbed] = useState<{ title: string; url: string } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<{
    score: number;
    max_score: number;
    passed: boolean;
    explanations?: Array<{ question_id: string; correct: boolean; explanation: string | null }>;
  } | null>(null);

  const activeLesson = lessons.find((l) => l.difficulty === selectedLevel) ?? null;

  // Record "in_progress" view if user is signed in and opens a published lesson
  useEffect(() => {
    if (!activeLesson) return;
    apiFetch("/api/progress", {
      method: "PUT",
      body: JSON.stringify({
        lessonId: activeLesson.id,
        status: completed ? "completed" : "in_progress",
        progressPct: completed ? 100 : 25,
      }),
    }).catch(() => {});
  }, [activeLesson?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function toggleBookmark() {
    if (!activeLesson) return;
    setStatusMsg(null);
    const prev = bookmarked;
    setBookmarked(!prev);
    try {
      if (prev) {
        await apiFetch(`/api/bookmarks?lessonId=${encodeURIComponent(activeLesson.id)}`, {
          method: "DELETE",
        });
        setStatusMsg("Removed from bookmarks.");
      } else {
        await apiFetch("/api/bookmarks", {
          method: "PUT",
          body: JSON.stringify({ lessonId: activeLesson.id }),
        });
        setStatusMsg("Lesson saved to bookmarks.");
      }
    } catch (e) {
      setBookmarked(prev);
      setStatusMsg(e instanceof Error ? e.message : "Sign in to bookmark lessons.");
    }
  }

  async function markComplete() {
    if (!activeLesson) return;
    setStatusMsg(null);
    try {
      await apiFetch("/api/progress", {
        method: "PUT",
        body: JSON.stringify({
          lessonId: activeLesson.id,
          status: "completed",
          progressPct: 100,
        }),
      });
      setCompleted(true);
      setStatusMsg("Lesson completed! Your streak and dashboard progress have been updated.");
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Sign in to save learning progress.");
    }
  }

  async function handleQuizSubmit(e: React.FormEvent, quizId: string) {
    e.preventDefault();
    setStatusMsg(null);
    const payload = Object.entries(answers).map(([question_id, option_id]) => ({
      question_id,
      option_id,
    }));
    if (payload.length === 0) {
      setStatusMsg("Select at least one answer before submitting.");
      return;
    }
    try {
      const res = await apiFetch<typeof quizResult>(`/api/quizzes/${quizId}/attempt`, {
        method: "POST",
        body: JSON.stringify({ answers: payload }),
      });
      setQuizResult(res.data);
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : "Sign in to submit quiz attempts.");
    }
  }

  const body = (activeLesson?.body ?? {}) as Record<string, unknown>;
  const isHealthDomain =
    topic.subject?.category?.slug === "medicine-and-human-body" ||
    Boolean(asString(body.medical_disclaimer));

  const furtherReadings = (activeLesson?.resources ?? []).filter((r) => r.kind !== "video");
  const lessonVideos = (activeLesson?.resources ?? []).filter((r) => r.kind === "video");
  const topicVideos = media.filter((m) => m.kind === "video" || m.kind === "channel" || m.kind === "documentary");
  const activeQuiz = activeLesson?.quizzes?.find((q) => q.status === "published") ?? activeLesson?.quizzes?.[0] ?? null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--fg-muted)]" aria-label="Breadcrumb">
        <Link href="/library" className="hover:text-[var(--fg-primary)]">Library</Link>
        {topic.subject?.category && (
          <>
            <span>/</span>
            <Link href={`/library?category=${topic.subject.category.slug}`} className="hover:text-[var(--fg-primary)]">
              {topic.subject.category.name}
            </Link>
          </>
        )}
        {topic.subject && (
          <>
            <span>/</span>
            <span>{topic.subject.name}</span>
          </>
        )}
      </nav>

      {/* Header */}
      <header className="mt-4 border-b border-[var(--border-subtle)] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(["beginner", "intermediate", "advanced"] as const).map((lvl) => {
              const available = lessons.some((l) => l.difficulty === lvl);
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevel(lvl)}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs uppercase transition ${
                    selectedLevel === lvl
                      ? "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)]"
                  }`}
                >
                  {lvl} {!available && "(Awaiting)"}
                </button>
              );
            })}
          </div>

          {activeLesson && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleBookmark}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  bookmarked
                    ? "border-[var(--accent-bronze)] bg-[var(--accent-bronze-soft)] text-[var(--fg-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)]"
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>{bookmarked ? "Saved" : "Save"}</span>
              </button>

              <button
                type="button"
                onClick={markComplete}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  completed
                    ? "bg-[var(--accent-viridian)] text-white"
                    : "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:opacity-90"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{completed ? "Completed" : "Mark Complete"}</span>
              </button>
            </div>
          )}
        </div>

        <h1 className="font-display mt-5 text-4xl text-[var(--fg-primary)] sm:text-5xl">
          {activeLesson ? activeLesson.title : topic.title}
        </h1>
        {(activeLesson?.summary || topic.summary) && (
          <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
            {activeLesson?.summary || topic.summary}
          </p>
        )}

        {activeLesson && (
          <div className="mt-4 flex flex-wrap items-center gap-3 font-mono text-xs text-[var(--fg-muted)]">
            <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-bronze-soft)] px-2 py-0.5 uppercase text-[var(--accent-bronze)]">
              <ShieldCheck className="h-3.5 w-3.5" />
              {activeLesson.review_status.replace(/_/g, " ")}
            </span>
            {activeLesson.reading_minutes && <span>{activeLesson.reading_minutes} min read</span>}
            {activeLesson.jurisdiction && <span>Jurisdiction: {activeLesson.jurisdiction}</span>}
            {activeLesson.last_verified_on && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                Verified {activeLesson.last_verified_on}
              </span>
            )}
            {activeLesson.ai_assisted && (
              <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5">AI-assisted draft</span>
            )}
            <span>v{activeLesson.version}</span>
          </div>
        )}

        {statusMsg && (
          <p className="mt-3 rounded-lg bg-[var(--accent-bronze-soft)] px-3 py-2 text-xs text-[var(--fg-primary)]">
            {statusMsg}
          </p>
        )}
      </header>

      {isHealthDomain && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-[var(--accent-crimson)]/40 bg-[var(--accent-crimson)]/10 p-4 text-xs leading-relaxed">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-crimson)]" />
          <p>
            {asString(body.medical_disclaimer) ??
              "Educational Information Notice: Content in Medicine & Human Body is strictly for general scientific education and is not professional medical advice, diagnosis, or treatment."}
          </p>
        </div>
      )}

      {/* Editorial Placeholder when level is awaiting publication */}
      {!activeLesson ? (
        <div className="mt-8 space-y-6">
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 sm:p-10">
            <div className="flex items-start gap-3">
              <FileEdit className="h-6 w-6 shrink-0 text-[var(--accent-bronze)]" />
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
                  Editorial Queue • {selectedLevel} Level
                </p>
                <h2 className="font-display mt-2 text-3xl text-[var(--fg-primary)]">
                  Lesson Awaiting Publication
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--fg-secondary)]">
                  This topic is part of the ARETE curriculum database, and its{" "}
                  <strong>{selectedLevel}</strong>-level 17-section lesson manuscript is currently
                  awaiting editorial authorship, primary-source citations, and verification review.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/admin"
                    className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)]"
                  >
                    Author in Admin Studio
                  </Link>
                  <Link
                    href="/qa"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-medium"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span>Ask in Community Q&A</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {(media.length > 0 || youtubeLectures.length > 0) && (
            <section className="arete-card rounded-2xl p-6">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Recommended Top-Viewed Video Lectures
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">
                Curated Lectures &amp; Topic Media
              </h2>

              {activeEmbed && (
                <div className="mt-4 overflow-hidden rounded-xl border bg-[var(--bg-elevated)] p-3">
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--fg-primary)]">
                      {activeEmbed.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveEmbed(null)}
                      className="rounded border px-2 py-0.5 font-mono text-[10px] hover:bg-[var(--bg-muted)]"
                    >
                      Close Player
                    </button>
                  </div>
                  <div className="aspect-video w-full overflow-hidden rounded-lg">
                    <iframe
                      src={activeEmbed.url}
                      title={activeEmbed.title}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                </div>
              )}

              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {media.map((m) => {
                  const embed = parseYouTubeEmbedUrl(m.url);
                  return (
                    <li key={m.id} className="rounded-xl border border-[var(--border-subtle)] p-4 text-xs">
                      <p className="font-mono text-[10px] uppercase text-[var(--accent-bronze)]">{m.kind}</p>
                      <p className="mt-1 font-semibold text-[var(--fg-primary)]">{m.title}</p>
                      {m.creator && <p className="mt-0.5 text-[var(--fg-muted)]">{m.creator}</p>}
                      {m.note && <p className="mt-1 text-[var(--fg-secondary)]">{m.note}</p>}
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        {embed && (
                          <button
                            type="button"
                            onClick={() => setActiveEmbed({ title: m.title, url: embed })}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 font-semibold text-[var(--accent-primary-fg)]"
                          >
                            <PlayCircle className="h-3.5 w-3.5" /> Watch Inside ARETE
                          </button>
                        )}
                        {m.url && (
                          <a
                            href={m.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                          >
                            Open on YouTube <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </li>
                  );
                })}
                {youtubeLectures.map((v) => {
                  const viewStr = formatViewCount(v.viewCount);
                  return (
                    <li key={v.id} className="rounded-xl border border-[var(--border-subtle)] p-4 text-xs">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                        <span>{v.channelTitle}</span>
                        {viewStr && <span>• {viewStr}</span>}
                        {v.durationLabel && <span>• {v.durationLabel}</span>}
                      </div>
                      <p className="mt-1 font-semibold text-[var(--fg-primary)]">{v.title}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveEmbed({ title: v.title, url: v.embedUrl })}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 font-semibold text-[var(--accent-primary-fg)]"
                        >
                          <PlayCircle className="h-3.5 w-3.5" /> Watch Inside ARETE
                        </button>
                        <a
                          href={v.watchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                        >
                          Open on YouTube <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      ) : (
        /* 17-SECTION STRUCTURED LEARNING PAGE */
        <article className="mt-8 space-y-6">
          {[
            { num: "01", title: "Topic Introduction", text: asString(body.intro) ?? asString(body.introduction) },
            { num: "02", title: "What Is This?", text: asString(body.what_is_this) },
            { num: "03", title: "Why Should You Understand It?", text: asString(body.why_it_matters) ?? asString(body.why_understand) },
            { num: "04", title: "Simple Explanation", text: asString(body.simple) ?? asString(body.simple_explanation) },
            { num: "05", title: "Detailed Explanation", text: asString(body.detailed) ?? asString(body.detailed_explanation) },
          ].map(
            (sec) =>
              sec.text && (
                <section key={sec.num} className="arete-card rounded-2xl p-6 sm:p-7">
                  <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                    Section {sec.num}
                  </p>
                  <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                    {sec.title}
                  </h2>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[var(--fg-secondary)] sm:text-base">
                    {sec.text}
                  </p>
                </section>
              )
          )}

          {/* 06. Real-world examples */}
          {asList(body.examples ?? body.real_world_examples).length > 0 && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 06
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Real-World Examples
              </h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {asList(body.examples ?? body.real_world_examples).map((item, i) => (
                  <div key={i} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs">
                    {typeof item === "string" ? (
                      <p className="text-[var(--fg-secondary)]">{item}</p>
                    ) : (
                      <>
                        <p className="font-semibold text-sm text-[var(--fg-primary)]">{item.title}</p>
                        <p className="mt-1.5 text-[var(--fg-secondary)]">{item.description ?? item.text}</p>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 07. Important concepts */}
          {asList(body.concepts ?? body.important_concepts).length > 0 && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 07
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Important Concepts
              </h2>
              <dl className="mt-4 space-y-3">
                {asList(body.concepts ?? body.important_concepts).map((c, i) => (
                  <div key={i} className="border-l-2 border-[var(--accent-bronze)] pl-4 text-xs">
                    {typeof c === "string" ? (
                      <dd className="text-[var(--fg-secondary)]">{c}</dd>
                    ) : (
                      <>
                        <dt className="text-sm font-semibold text-[var(--fg-primary)]">{c.term ?? c.title}</dt>
                        <dd className="mt-1 text-[var(--fg-secondary)]">{c.explanation ?? c.description}</dd>
                      </>
                    )}
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* 08. Historical background */}
          {(asString(body.history) ?? asString(body.historical_background)) && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 08
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Historical Background
              </h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[var(--fg-secondary)]">
                {asString(body.history) ?? asString(body.historical_background)}
              </p>
            </section>
          )}

          {/* 09. Practical applications */}
          {asList(body.applications ?? body.practical_applications).length > 0 && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 09
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Practical Applications
              </h2>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-[var(--fg-secondary)]">
                {asList(body.applications ?? body.practical_applications).map((a, i) => (
                  <li key={i}>{typeof a === "string" ? a : a.description ?? a.title}</li>
                ))}
              </ul>
            </section>
          )}

          {/* 10. Common misconceptions */}
          {asList(body.misconceptions ?? body.common_misconceptions).length > 0 && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 10
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Common Misconceptions
              </h2>
              <div className="mt-4 space-y-3">
                {asList(body.misconceptions ?? body.common_misconceptions).map((m, i) => (
                  <div key={i} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs">
                    {typeof m === "string" ? (
                      <p className="text-[var(--fg-secondary)]">{m}</p>
                    ) : (
                      <>
                        <p className="flex items-center gap-1.5 font-semibold text-[var(--accent-crimson)]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Myth: {m.misconception ?? m.myth}
                        </p>
                        <p className="mt-1.5 text-[var(--fg-secondary)]">
                          <strong>Reality:</strong> {m.reality}
                        </p>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 11. Important terminology */}
          {asList(body.terminology ?? body.important_terminology).length > 0 && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 11
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Important Terminology
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {asList(body.terminology ?? body.important_terminology).map((t, i) => (
                  <div key={i} className="rounded-xl border border-[var(--border-subtle)] p-3.5 text-xs">
                    {typeof t === "string" ? (
                      <p>{t}</p>
                    ) : (
                      <>
                        <p className="font-mono font-semibold text-[var(--fg-primary)]">{t.term}</p>
                        <p className="mt-1 text-[var(--fg-secondary)]">{t.definition}</p>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 12. Key takeaways */}
          {asList(body.takeaways ?? body.key_takeaways).length > 0 && (
            <section className="rounded-2xl border border-[var(--accent-bronze)]/40 bg-[var(--accent-bronze-soft)] p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 12
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Key Takeaways
              </h2>
              <ul className="mt-4 space-y-2 text-sm text-[var(--fg-primary)]">
                {asList(body.takeaways ?? body.key_takeaways).map((k, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-bronze)]" />
                    <span>{typeof k === "string" ? k : k.text ?? k.title}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 13 & 14 & 15: Further Reading, Videos, References */}
          <div className="grid gap-6 md:grid-cols-2">
            <section className="arete-card rounded-2xl p-6">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Sections 13 & 14
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">
                Further Reading &amp; Top-Viewed Videos
              </h2>
              {activeEmbed && (
                <div className="mt-4 overflow-hidden rounded-xl border bg-[var(--bg-elevated)] p-3">
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--fg-primary)]">
                      {activeEmbed.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveEmbed(null)}
                      className="rounded border px-2 py-0.5 font-mono text-[10px] hover:bg-[var(--bg-muted)]"
                    >
                      Close Player
                    </button>
                  </div>
                  <div className="aspect-video w-full overflow-hidden rounded-lg">
                    <iframe
                      src={activeEmbed.url}
                      title={activeEmbed.title}
                      className="h-full w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                </div>
              )}
              {furtherReadings.length === 0 &&
              lessonVideos.length === 0 &&
              topicVideos.length === 0 &&
              youtubeLectures.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--fg-muted)]">No supplemental resources attached yet.</p>
              ) : (
                <ul className="mt-4 space-y-2.5 text-xs">
                  {[...furtherReadings, ...lessonVideos].map((r) => {
                    const embed = parseYouTubeEmbedUrl(r.url);
                    return (
                      <li key={r.id} className="rounded-xl border border-[var(--border-subtle)] p-3">
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                          {r.kind === "video" ? <PlayCircle className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}
                          {r.kind.replace(/_/g, " ")}
                        </span>
                        <p className="mt-1 font-semibold text-[var(--fg-primary)]">{r.title}</p>
                        {r.creator && <p className="text-[var(--fg-muted)]">{r.creator}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          {embed && (
                            <button
                              type="button"
                              onClick={() => setActiveEmbed({ title: r.title, url: embed })}
                              className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-primary)] px-2.5 py-1 font-semibold text-[var(--accent-primary-fg)]"
                            >
                              <PlayCircle className="h-3.5 w-3.5" /> Watch Inside ARETE
                            </button>
                          )}
                          {r.url && (
                            <a
                              href={r.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                            >
                              Open Source <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </li>
                    );
                  })}
                  {topicVideos.map((m) => {
                    const embed = parseYouTubeEmbedUrl(m.url);
                    return (
                      <li key={m.id} className="rounded-xl border border-[var(--border-subtle)] p-3">
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                          <Film className="h-3.5 w-3.5" />
                          {m.kind}
                        </span>
                        <p className="mt-1 font-semibold text-[var(--fg-primary)]">{m.title}</p>
                        {m.note && <p className="mt-0.5 text-[var(--fg-secondary)]">{m.note}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          {embed && (
                            <button
                              type="button"
                              onClick={() => setActiveEmbed({ title: m.title, url: embed })}
                              className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-primary)] px-2.5 py-1 font-semibold text-[var(--accent-primary-fg)]"
                            >
                              <PlayCircle className="h-3.5 w-3.5" /> Watch Inside ARETE
                            </button>
                          )}
                          {m.url && (
                            <a
                              href={m.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                            >
                              Open on YouTube <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </li>
                    );
                  })}
                  {youtubeLectures.map((v) => {
                    const viewStr = formatViewCount(v.viewCount);
                    return (
                      <li key={v.id} className="rounded-xl border border-[var(--border-subtle)] p-3">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                          <PlayCircle className="h-3.5 w-3.5" />
                          <span>{v.channelTitle}</span>
                          {viewStr && <span>• {viewStr}</span>}
                          {v.durationLabel && <span>• {v.durationLabel}</span>}
                        </div>
                        <p className="mt-1 font-semibold text-[var(--fg-primary)]">{v.title}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setActiveEmbed({ title: v.title, url: v.embedUrl })}
                            className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-primary)] px-2.5 py-1 font-semibold text-[var(--accent-primary-fg)]"
                          >
                            <PlayCircle className="h-3.5 w-3.5" /> Watch Inside ARETE
                          </button>
                          <a
                            href={v.watchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                          >
                            Open on YouTube <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="arete-card rounded-2xl p-6">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 15
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">
                References & Citations
              </h2>
              {activeLesson.references.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--fg-muted)]">No references attached.</p>
              ) : (
                <ol className="mt-4 list-decimal space-y-2.5 pl-4 text-xs text-[var(--fg-secondary)]">
                  {activeLesson.references.map((ref) => (
                    <li key={ref.id}>
                      <p className="font-medium text-[var(--fg-primary)]">{ref.citation}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[10px] text-[var(--fg-muted)]">
                        <span className="uppercase">{ref.source_type}</span>
                        {ref.accessed_on && <span>Accessed {ref.accessed_on}</span>}
                        {ref.url && (
                          <a
                            href={ref.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                          >
                            Source <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          {/* 16. Related topics */}
          <section className="arete-card rounded-2xl p-6">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
              Section 16
            </p>
            <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">Related Topics</h2>
            {related.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--fg-muted)]">
                Explore more topics inside{" "}
                <Link href="/library" className="text-[var(--accent-primary)] underline">
                  the Knowledge Library
                </Link>
                .
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {related.map((rt) => (
                  <Link
                    key={rt.id}
                    href={`/topics/${rt.slug}`}
                    className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)]"
                  >
                    {rt.title} →
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* 17. Knowledge-check quiz */}
          {activeQuiz && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 17 • Knowledge Check (Pass Mark: {activeQuiz.pass_mark}%)
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                {activeQuiz.title}
              </h2>

              <form onSubmit={(e) => handleQuizSubmit(e, activeQuiz.id)} className="mt-5 space-y-5">
                {activeQuiz.questions.map((q, qIdx) => {
                  const exp = quizResult?.explanations?.find((e) => e.question_id === q.id);
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4"
                    >
                      <p className="text-sm font-semibold text-[var(--fg-primary)]">
                        {qIdx + 1}. {q.prompt}
                      </p>
                      <div className="mt-3 space-y-2">
                        {q.options.map((opt) => (
                          <label
                            key={opt.id}
                            className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs hover:border-[var(--border-strong)]"
                          >
                            <input
                              type="radio"
                              name={`q-${q.id}`}
                              value={opt.id}
                              checked={answers[q.id] === opt.id}
                              onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))}
                            />
                            <span className="text-[var(--fg-primary)]">{opt.option_text}</span>
                          </label>
                        ))}
                      </div>
                      {exp && (
                        <p
                          className={`mt-3 text-xs font-medium ${
                            exp.correct ? "text-[var(--accent-viridian)]" : "text-[var(--accent-crimson)]"
                          }`}
                        >
                          {exp.correct ? "Correct" : "Incorrect"}
                          {exp.explanation ? ` — ${exp.explanation}` : ""}
                        </p>
                      )}
                    </div>
                  );
                })}

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="submit"
                    className="rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
                  >
                    Submit Knowledge Check
                  </button>
                  {quizResult && (
                    <span className="font-mono text-sm font-semibold text-[var(--fg-primary)]">
                      Score: {quizResult.score}/{quizResult.max_score} ({quizResult.passed ? "PASSED" : "TRY AGAIN"})
                    </span>
                  )}
                </div>
              </form>
            </section>
          )}
        </article>
      )}
    </div>
  );
}
