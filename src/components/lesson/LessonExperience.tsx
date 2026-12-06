'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileEdit,
  HelpCircle,
  PlayCircle,
  ShieldAlert,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { DifficultyLevel, LessonRecord } from '@/types/database';

interface QuizQuestionUI {
  id: string;
  question_text: string;
  explanation: string;
  quiz_options: Array<{ id: string; option_text: string; sort_order: number }>;
}

interface QuizUI {
  id: string;
  lesson_id: string;
  title: string;
  passing_score: number;
  quiz_questions: QuizQuestionUI[];
}

export function LessonExperience({
  topic,
  lessons,
  references,
  resources,
  quizzes,
  isLiveDatabase,
}: {
  topic: {
    id: string;
    slug: string;
    name: string;
    summary: string;
    difficulty: DifficultyLevel;
    estimated_minutes: number;
    program_type: string;
    jurisdiction: string | null;
    metadata: Record<string, unknown>;
    subjects?: {
      slug: string;
      name: string;
      categories?: { code: string; slug: string; name: string };
    };
  };
  lessons: LessonRecord[];
  references: Array<{
    id: string;
    lesson_id: string;
    citation_text: string;
    source_title: string;
    source_url: string | null;
    publisher: string | null;
    source_type: string;
  }>;
  resources: Array<{
    id: string;
    lesson_id: string;
    resource_type: string;
    title: string;
    url: string | null;
    author_or_channel: string | null;
    description: string | null;
  }>;
  quizzes: QuizUI[];
  isLiveDatabase: boolean;
}) {
  const [selectedLevel, setSelectedLevel] = useState<DifficultyLevel>(
    lessons[0]?.level ?? topic.difficulty ?? 'beginner'
  );
  const [bookmarked, setBookmarked] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<{
    score: number;
    passed: boolean;
    results: Array<{ question_id: string; is_correct: boolean; explanation: string }>;
  } | null>(null);

  const activeLesson =
    lessons.find((l) => l.level === selectedLevel) ?? lessons[0] ?? null;

  const activeRefs = activeLesson
    ? references.filter((r) => r.lesson_id === activeLesson.id)
    : [];
  const activeResources = activeLesson
    ? resources.filter((r) => r.lesson_id === activeLesson.id)
    : [];
  const activeQuiz = activeLesson
    ? quizzes.find((q) => q.lesson_id === activeLesson.id) ?? null
    : null;

  // Sync user bookmark & completion status + subscribe to cross-session realtime updates
  useEffect(() => {
    if (!isLiveDatabase || !activeLesson || activeLesson.id.startsWith('preview-')) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let channel: ReturnType<typeof supabase.channel> | null = null;
    let mounted = true;

    async function loadUserState() {
      if (!supabase || !activeLesson) return;
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !mounted) return;

      const [{ data: bm }, { data: prog }] = await Promise.all([
        supabase
          .from('lesson_bookmarks')
          .select('id')
          .eq('user_id', user.id)
          .eq('lesson_id', activeLesson.id)
          .maybeSingle(),
        supabase
          .from('user_learning_progress')
          .select('status')
          .eq('user_id', user.id)
          .eq('lesson_id', activeLesson.id)
          .maybeSingle(),
      ]);

      if (!mounted) return;
      setBookmarked(Boolean(bm));
      setCompleted(prog?.status === 'completed');

      channel = supabase
        .channel(`progress:${user.id}:${activeLesson.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'user_learning_progress',
            filter: `user_id=eq.${user.id}`,
          },
          (payload: { new?: { lesson_id?: string; status?: string } }) => {
            if (payload.new?.lesson_id === activeLesson.id) {
              setCompleted(payload.new.status === 'completed');
            }
          }
        )
        .subscribe();
    }

    loadUserState();
    return () => {
      mounted = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, [isLiveDatabase, activeLesson]);

  async function toggleBookmark() {
    if (!activeLesson || activeLesson.id.startsWith('preview-')) {
      setStatusMessage('Connect Supabase & sign in to save bookmarks persistently.');
      return;
    }
    const prev = bookmarked;
    setBookmarked(!prev);
    const res = await fetch('/api/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lesson_id: activeLesson.id }),
    });
    if (!res.ok) {
      setBookmarked(prev);
      setStatusMessage('Sign in required to save bookmarks.');
    } else {
      const json = await res.json();
      setBookmarked(json.bookmarked);
      setStatusMessage(json.bookmarked ? 'Saved to bookmarks.' : 'Removed from bookmarks.');
    }
  }

  async function markComplete() {
    if (!activeLesson || activeLesson.id.startsWith('preview-')) {
      setStatusMessage('Connect Supabase & sign in to record persistent progress.');
      return;
    }
    const res = await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lesson_id: activeLesson.id,
        topic_id: topic.id,
        progress_percent: 100,
        last_section: 'key_takeaways',
        status: 'completed',
        minutes_spent: activeLesson.reading_time_minutes,
      }),
    });
    if (!res.ok) {
      setStatusMessage('Sign in required to save learning progress.');
      return;
    }
    setCompleted(true);
    setStatusMessage('Lesson marked complete! Streak & XP updated.');
  }

  async function submitQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuiz) return;

    if (activeQuiz.id.startsWith('quiz-')) {
      setStatusMessage('Connect Supabase & sign in to submit server-graded quizzes.');
      return;
    }

    const answers = Object.entries(selectedAnswers).map(([question_id, selected_option_id]) => ({
      question_id,
      selected_option_id,
    }));

    const res = await fetch('/api/quizzes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quiz_id: activeQuiz.id, answers }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setStatusMessage(err.error ?? 'Sign in to submit quiz attempts.');
      return;
    }
    const data = await res.json();
    setQuizResult(data);
  }

  const content = activeLesson?.content ?? {};
  const readings = activeResources.filter((r) => r.resource_type !== 'video');
  const videos = activeResources.filter((r) => r.resource_type === 'video');

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--fg-muted)]" aria-label="Breadcrumb">
        <Link href="/library" className="hover:text-[var(--fg-primary)]">Library</Link>
        {topic.subjects?.categories && (
          <>
            <span>/</span>
            <Link
              href={`/library?category=${topic.subjects.categories.slug}`}
              className="hover:text-[var(--fg-primary)]"
            >
              {topic.subjects.categories.name}
            </Link>
          </>
        )}
        {topic.subjects && (
          <>
            <span>/</span>
            <span>{topic.subjects.name}</span>
          </>
        )}
      </nav>

      {/* Header */}
      <header className="mt-4 border-b border-[var(--border-subtle)] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => {
              const hasLevel = lessons.some((l) => l.level === lvl);
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevel(lvl)}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs uppercase transition ${
                    selectedLevel === lvl
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)]'
                  }`}
                >
                  {lvl} {!hasLevel && '(Pending)'}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleBookmark}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                bookmarked
                  ? 'border-[var(--accent-bronze)] bg-[var(--accent-bronze-soft)] text-[var(--fg-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)]'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>{bookmarked ? 'Bookmarked' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={markComplete}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                completed
                  ? 'bg-[var(--accent-viridian)] text-white'
                  : 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:opacity-90'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{completed ? 'Completed' : 'Mark Complete'}</span>
            </button>
          </div>
        </div>

        <h1 className="font-display mt-5 text-4xl text-[var(--fg-primary)] sm:text-5xl">
          {activeLesson ? activeLesson.title : topic.name}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[var(--fg-secondary)]">{topic.summary}</p>

        <div className="mt-4 flex flex-wrap items-center gap-4 font-mono text-xs text-[var(--fg-muted)]">
          <span>Reading time: {activeLesson?.reading_time_minutes ?? topic.estimated_minutes} min</span>
          {topic.jurisdiction && <span>Jurisdiction: {topic.jurisdiction}</span>}
          {activeLesson?.last_verified_at && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              Verified: {new Date(activeLesson.last_verified_at).toLocaleDateString()}
            </span>
          )}
        </div>

        {statusMessage && (
          <p className="mt-3 rounded-lg bg-[var(--accent-bronze-soft)] px-3 py-2 text-xs text-[var(--fg-primary)]">
            {statusMessage}
          </p>
        )}
      </header>

      {/* Medical / Educational Notice if present */}
      {(content.medical_disclaimer ||
        topic.subjects?.categories?.slug === 'medicine-and-human-body') && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-[var(--accent-crimson)]/40 bg-[var(--accent-crimson)]/10 p-4 text-xs leading-relaxed text-[var(--fg-primary)]">
          <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--accent-crimson)] mt-0.5" />
          <p>
            {content.medical_disclaimer ??
              'Educational Notice: Health, physiology, and medical literacy modules on ARETE are strictly for general education and are not professional medical advice, diagnosis, or treatment.'}
          </p>
        </div>
      )}

      {/* Editorial Placeholder when level or full manuscript is awaiting publication */}
      {!activeLesson || activeLesson.level !== selectedLevel ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 sm:p-10">
          <div className="flex items-start gap-3">
            <FileEdit className="h-6 w-6 shrink-0 text-[var(--accent-bronze)]" />
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
                Editorial Queue • {selectedLevel} Level
              </p>
              <h2 className="font-display mt-2 text-3xl text-[var(--fg-primary)]">
                Lesson Awaiting Editorial Publication
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--fg-secondary)]">
                This topic is registered in the ARETE curriculum database, and its{' '}
                <strong>{selectedLevel}</strong>-level 17-section manuscript is currently awaiting
                editorial authorship and primary-source verification. ARETE never generates
                unverified statistics, citations, or historical claims to fill missing lessons.
              </p>

              {Boolean(topic.metadata && Object.keys(topic.metadata).length > 0) && (
                <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                  <p className="font-mono text-xs font-semibold uppercase text-[var(--fg-muted)]">
                    Verified Curriculum Metadata
                  </p>
                  <dl className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                    {Object.entries(topic.metadata).map(([k, v]) => (
                      <div key={k}>
                        <dt className="font-mono uppercase text-[10px] text-[var(--fg-muted)]">{k.replace(/_/g, ' ')}</dt>
                        <dd className="text-[var(--fg-primary)]">{String(v)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)]"
                >
                  <span>Author in Editor Studio</span>
                </Link>
                <Link
                  href="/qa"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-medium text-[var(--fg-primary)]"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>Ask Community Q&A</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* 17-SECTION STRUCTURED LESSON VIEW */
        <article className="mt-8 space-y-8">
          {[
            { num: '01', title: 'Topic Introduction', text: content.introduction },
            { num: '02', title: 'What Is This?', text: content.what_is_this },
            { num: '03', title: 'Why Should You Understand It?', text: content.why_understand },
            { num: '04', title: 'Simple Explanation', text: content.simple_explanation },
            { num: '05', title: 'Detailed Explanation', text: content.detailed_explanation },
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
                  <p className="mt-3 text-sm leading-7 text-[var(--fg-secondary)] sm:text-base">
                    {sec.text}
                  </p>
                </section>
              )
          )}

          {/* 06. Real-World Examples */}
          {content.real_world_examples && content.real_world_examples.length > 0 && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 06
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Real-World Examples
              </h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {content.real_world_examples.map((ex, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4"
                  >
                    <h3 className="text-sm font-semibold text-[var(--fg-primary)]">{ex.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-secondary)]">
                      {ex.description}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 07. Important Concepts */}
          {content.important_concepts && content.important_concepts.length > 0 && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 07
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Important Concepts
              </h2>
              <dl className="mt-4 space-y-3">
                {content.important_concepts.map((c, i) => (
                  <div key={i} className="border-l-2 border-[var(--accent-bronze)] pl-4">
                    <dt className="text-sm font-semibold text-[var(--fg-primary)]">{c.term}</dt>
                    <dd className="mt-1 text-xs leading-relaxed text-[var(--fg-secondary)]">
                      {c.explanation}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* 08. Historical Background */}
          {content.historical_background && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 08
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Historical Background
              </h2>
              <p className="mt-3 text-sm leading-7 text-[var(--fg-secondary)]">
                {content.historical_background}
              </p>
            </section>
          )}

          {/* 09. Practical Applications */}
          {content.practical_applications && content.practical_applications.length > 0 && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 09
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Practical Applications
              </h2>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-[var(--fg-secondary)]">
                {content.practical_applications.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>
          )}

          {/* 10. Common Misconceptions */}
          {content.common_misconceptions && content.common_misconceptions.length > 0 && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 10
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Common Misconceptions
              </h2>
              <div className="mt-4 space-y-3">
                {content.common_misconceptions.map((m, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs"
                  >
                    <p className="flex items-center gap-1.5 font-semibold text-[var(--accent-crimson)]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Myth: {m.misconception}
                    </p>
                    <p className="mt-1.5 leading-relaxed text-[var(--fg-secondary)]">
                      <strong>Reality:</strong> {m.reality}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 11. Important Terminology */}
          {content.important_terminology && content.important_terminology.length > 0 && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 11
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Important Terminology
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {content.important_terminology.map((t, i) => (
                  <div key={i} className="rounded-xl border border-[var(--border-subtle)] p-3.5">
                    <p className="font-mono text-xs font-semibold text-[var(--fg-primary)]">{t.term}</p>
                    <p className="mt-1 text-xs text-[var(--fg-secondary)]">{t.definition}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 12. Key Takeaways */}
          {content.key_takeaways && content.key_takeaways.length > 0 && (
            <section className="rounded-2xl border border-[var(--accent-bronze)]/40 bg-[var(--accent-bronze-soft)] p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 12
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                Key Takeaways
              </h2>
              <ul className="mt-4 space-y-2 text-sm text-[var(--fg-primary)]">
                {content.key_takeaways.map((k, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-bronze)]" />
                    <span>{k}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 13, 14, 15: Further Reading, Videos, References */}
          <div className="grid gap-6 md:grid-cols-2">
            <section className="arete-card rounded-2xl p-6">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Sections 13 & 14
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">
                Further Reading & Videos
              </h2>
              {readings.length === 0 && videos.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--fg-muted)]">No supplemental resources attached yet.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {[...readings, ...videos].map((res) => (
                    <li key={res.id} className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                        {res.resource_type === 'video' ? (
                          <PlayCircle className="h-3.5 w-3.5" />
                        ) : (
                          <BookOpen className="h-3.5 w-3.5" />
                        )}
                        <span>{res.resource_type}</span>
                      </div>
                      {res.url ? (
                        <a
                          href={res.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 font-semibold text-[var(--fg-primary)] hover:underline"
                        >
                          <span>{res.title}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <p className="mt-1 font-semibold text-[var(--fg-primary)]">{res.title}</p>
                      )}
                      {res.description && (
                        <p className="mt-1 text-[var(--fg-secondary)]">{res.description}</p>
                      )}
                    </li>
                  ))}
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
              {activeRefs.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--fg-muted)]">Citations pending verification.</p>
              ) : (
                <ol className="mt-4 list-decimal space-y-2.5 pl-4 text-xs text-[var(--fg-secondary)]">
                  {activeRefs.map((ref) => (
                    <li key={ref.id}>
                      <p className="font-medium text-[var(--fg-primary)]">{ref.citation_text}</p>
                      {ref.source_url && (
                        <a
                          href={ref.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                        >
                          <span>{ref.publisher ?? ref.source_title}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          {/* 16. Related Topics */}
          <section className="arete-card rounded-2xl p-6">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
              Section 16
            </p>
            <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">Related Exploration</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href="/library"
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)]"
              >
                Browse {topic.subjects?.name ?? 'Curriculum'} →
              </Link>
              <Link
                href="/qa"
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)]"
              >
                Discuss in Q&A →
              </Link>
            </div>
          </section>

          {/* 17. Knowledge-Check Questions */}
          {activeQuiz && (
            <section className="arete-card rounded-2xl p-6 sm:p-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 17 • Knowledge Check
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                {activeQuiz.title}
              </h2>

              <form onSubmit={submitQuiz} className="mt-5 space-y-5">
                {activeQuiz.quiz_questions.map((q, qIdx) => {
                  const graded = quizResult?.results.find((r) => r.question_id === q.id);
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4"
                    >
                      <p className="text-sm font-semibold text-[var(--fg-primary)]">
                        {qIdx + 1}. {q.question_text}
                      </p>
                      <div className="mt-3 space-y-2">
                        {q.quiz_options.map((opt) => (
                          <label
                            key={opt.id}
                            className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs hover:border-[var(--border-strong)]"
                          >
                            <input
                              type="radio"
                              name={`question-${q.id}`}
                              value={opt.id}
                              checked={selectedAnswers[q.id] === opt.id}
                              onChange={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                              }
                            />
                            <span className="text-[var(--fg-primary)]">{opt.option_text}</span>
                          </label>
                        ))}
                      </div>
                      {graded && (
                        <p
                          className={`mt-3 text-xs font-medium ${
                            graded.is_correct
                              ? 'text-[var(--accent-viridian)]'
                              : 'text-[var(--accent-crimson)]'
                          }`}
                        >
                          {graded.is_correct ? 'Correct — ' : 'Incorrect — '}
                          {graded.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="submit"
                    className="rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)] hover:opacity-90"
                  >
                    Submit Knowledge Check
                  </button>
                  {quizResult && (
                    <span className="font-mono text-sm font-semibold text-[var(--fg-primary)]">
                      Score: {quizResult.score}% ({quizResult.passed ? 'PASSED' : 'RETRY'})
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
