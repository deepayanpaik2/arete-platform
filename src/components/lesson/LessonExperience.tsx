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
  MessageSquare,
  PlayCircle,
  ShieldAlert,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { getDomainGuide } from '@/data/domain-knowledge-guides';
import type { DifficultyLevel, LessonRecord } from '@/types/database';
import type {
  LiveRedditPost,
  LiveTopicVideo,
  LiveWikipediaSummary,
} from '@/app/api/topic-intel/route';
import type { LiveRssArticle } from '@/lib/rss';
import { TextToAudioPlayer } from '@/components/audio/TextToAudioPlayer';
import { ConceptDiagram } from '@/components/visuals/ConceptDiagram';
import { StudyToolkit } from '@/components/study/StudyToolkit';

function formatViewCount(views: number | null): string | null {
  if (!views) return null;
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M views`;
  if (views >= 1_000) return `${Math.round(views / 1_000)}K views`;
  return `${views} views`;
}

function getYoutubeEmbedUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname.includes('youtube.com') && !parsed.hostname.includes('youtu.be')) {
      return null;
    }
    const v = parsed.searchParams.get('v');
    const list = parsed.searchParams.get('list');
    if (v) {
      return list
        ? `https://www.youtube-nocookie.com/embed/${v}?list=${list}`
        : `https://www.youtube-nocookie.com/embed/${v}`;
    }
    if (list) {
      return `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`;
    }
    return null;
  } catch {
    return null;
  }
}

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
  const [activeEmbedUrl, setActiveEmbedUrl] = useState<string | null>(null);
  const [videoLangFilter, setVideoLangFilter] = useState<'all' | 'en' | 'hi'>('all');
  const [expandedRssId, setExpandedRssId] = useState<string | null>(null);
  const [intel, setIntel] = useState<{
    wikipedia: LiveWikipediaSummary | null;
    youtubeConfigured: boolean;
    videos: LiveTopicVideo[];
    youtubeLectureSearchUrl: string;
    youtubeHindiLectureSearchUrl: string;
    redditConfigured: boolean;
    redditPosts: LiveRedditPost[];
    redditTopSearchUrl: string;
    rssArticles: LiveRssArticle[];
  } | null>(null);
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

  // Fetch live Wikipedia summary, top-viewed YouTube videos, and top Reddit threads
  useEffect(() => {
    let active = true;
    const catCode = topic.subjects?.categories?.code ?? 'A';
    const subName = topic.subjects?.name ?? '';
    const url = `/api/topic-intel?topic=${encodeURIComponent(
      topic.name
    )}&subject=${encodeURIComponent(subName)}&category=${encodeURIComponent(catCode)}&program=${encodeURIComponent(topic.program_type)}`;

    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setIntel(data);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [topic.name, topic.program_type, topic.subjects?.categories?.code, topic.subjects?.name]);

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
  const domainGuide = getDomainGuide(
    topic.subjects?.categories?.code ?? 'A',
    topic.program_type
  );
  const displayVideos: LiveTopicVideo[] =
    videos.length > 0
      ? videos.map((v, i) => {
          const embedUrl = getYoutubeEmbedUrl(v.url);
          const match = (v.url ?? '').match(/[?&]v=([^&]+)/);
          return {
            id: match?.[1] ?? `res-${i}`,
            title: v.title,
            channel: v.author_or_channel ?? 'Recommended Lecture',
            url: v.url ?? '',
            embedUrl,
            thumbnailUrl: match?.[1] ? `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg` : null,
            viewCount: null,
            durationSeconds: null,
            durationLabel: 'Full Lecture',
            language: 'en',
            description: v.description ?? '',
          };
        })
      : intel?.videos && intel.videos.length > 0
      ? intel.videos
      : domainGuide.videos.map((v, i) => {
          const match = v.url.match(/[?&]v=([^&]+)/);
          return {
            id: match?.[1] ?? `guide-${i}`,
            title: v.title,
            channel: v.channel,
            url: v.url,
            embedUrl: getYoutubeEmbedUrl(v.url),
            thumbnailUrl: match?.[1] ? `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg` : null,
            viewCount: null,
            durationSeconds: null,
            durationLabel: 'Full Lecture',
            language: 'en',
            description: v.description,
          };
        });

  const filteredVideos =
    videoLangFilter === 'all'
      ? displayVideos
      : displayVideos.filter((v) => v.language === videoLangFilter);

  const renderVideosSection = (sectionLabel: string) => (
    <section className="arete-card animate-editorial-in rounded-2xl p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
            <PlayCircle className="h-4 w-4" />
            <span>{sectionLabel} • No Shorts</span>
          </div>
          <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">
            Full Topic Lectures (English &amp; Hindi)
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'en', 'hi'] as const).map((lf) => (
            <button
              key={lf}
              type="button"
              onClick={() => setVideoLangFilter(lf)}
              className={`rounded-lg px-2.5 py-1 font-mono text-[11px] uppercase transition ${
                videoLangFilter === lf
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)]'
              }`}
            >
              {lf === 'all' ? 'All (EN + HI)' : lf === 'en' ? 'English' : 'Hindi'}
            </button>
          ))}
          {intel?.youtubeLectureSearchUrl && (
            <a
              href={intel.youtubeLectureSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-3 py-1 text-xs font-medium text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
            >
              <span>EN Lectures</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {intel?.youtubeHindiLectureSearchUrl && (
            <a
              href={intel.youtubeHindiLectureSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-3 py-1 text-xs font-medium text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
            >
              <span>Hindi Lectures</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 stagger-grid">
        {(filteredVideos.length > 0 ? filteredVideos : displayVideos).map((vid, idx) => {
          const embedUrl = vid.embedUrl ?? getYoutubeEmbedUrl(vid.url);
          const isPlaying = activeEmbedUrl === embedUrl && Boolean(embedUrl);
          const viewsLabel = formatViewCount(vid.viewCount);
          return (
            <div
              key={`${vid.id}-${idx}`}
              className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs"
            >
              {isPlaying && embedUrl ? (
                <div className="aspect-video w-full border-b border-[var(--border-subtle)]">
                  <iframe
                    src={embedUrl}
                    title={vid.title}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : vid.thumbnailUrl ? (
                <button
                  type="button"
                  onClick={() => embedUrl && setActiveEmbedUrl(embedUrl)}
                  className="group relative block aspect-video w-full overflow-hidden border-b border-[var(--border-subtle)] bg-black"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={vid.thumbnailUrl}
                    alt={vid.title}
                    loading="lazy"
                    className="h-full w-full object-cover opacity-90 transition group-hover:scale-[1.02] group-hover:opacity-100"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/80 px-3.5 py-1.5 font-mono text-[11px] font-semibold text-white">
                      <PlayCircle className="h-4 w-4 text-[var(--accent-bronze)]" />
                      <span>Play Full Lecture</span>
                    </span>
                  </span>
                </button>
              ) : null}

              <div className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[var(--accent-bronze-soft)] px-1.5 py-0.5 font-semibold text-[var(--accent-bronze)]">
                      {vid.language === 'hi' ? 'HINDI' : 'ENGLISH'}
                    </span>
                    <span className="text-[var(--accent-bronze)]">{vid.channel}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[var(--fg-muted)]">
                    {vid.durationLabel && <span>{vid.durationLabel}</span>}
                    {viewsLabel && <span>• {viewsLabel}</span>}
                  </div>
                </div>
                <h3 className="mt-1.5 text-sm font-semibold text-[var(--fg-primary)]">{vid.title}</h3>
                {vid.description && (
                  <p className="mt-1.5 line-clamp-2 leading-relaxed text-[var(--fg-secondary)]">
                    {vid.description}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {embedUrl && (
                    <button
                      type="button"
                      onClick={() => setActiveEmbedUrl(isPlaying ? null : embedUrl)}
                      className="arete-btn inline-flex items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-primary-fg)]"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      <span>{isPlaying ? 'Close Player' : 'Watch Inside ARETE'}</span>
                    </button>
                  )}
                  <a
                    href={vid.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    <span>Open on YouTube</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  const renderRssBriefingsSection = () =>
    intel?.rssArticles && intel.rssArticles.length > 0 ? (
      <section className="arete-card animate-editorial-in rounded-2xl p-6 sm:p-7">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
          Live Curated RSS Literature &amp; Briefings
        </p>
        <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">
          Detailed Articles &amp; Text-to-Audio Feed
        </h2>
        <div className="mt-4 space-y-4">
          {intel.rssArticles.map((art) => {
            const expanded = expandedRssId === art.id;
            return (
              <div
                key={art.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[var(--fg-muted)]">
                  <span className="rounded bg-[var(--accent-bronze-soft)] px-2 py-0.5 font-semibold uppercase text-[var(--accent-bronze)]">
                    {art.sourceName}
                  </span>
                  <span>
                    {art.readMinutes} min read • {art.wordCount} words
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-[var(--fg-primary)]">{art.title}</h3>
                <p className="mt-1.5 leading-relaxed text-[var(--fg-secondary)]">
                  {expanded ? art.detailedText : art.summary}
                </p>
                <div className="mt-3 space-y-2.5">
                  <TextToAudioPlayer
                    compact
                    title={art.title}
                    text={`${art.title}. ${art.detailedText}`}
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedRssId(expanded ? null : art.id)}
                      className="rounded-lg border border-[var(--border-strong)] px-3 py-1 font-medium text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
                    >
                      {expanded ? 'Show Summary' : 'Read Full RSS Text'}
                    </button>
                    <a
                      href={art.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                    >
                      <span>Source Article</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    ) : null;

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

      {/* Rich Topic Study Guide when bespoke 17-section manuscript for this level is awaiting publication */}
      {!activeLesson || activeLesson.level !== selectedLevel ? (
        <div className="mt-8 space-y-6">
          <div className="arete-card rounded-2xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-bronze-soft)] px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider text-[var(--accent-bronze)]">
                <FileEdit className="h-3.5 w-3.5" />
                Foundational Study Guide • {selectedLevel} Level Manuscript Queued
              </span>
              <span className="font-mono text-xs text-[var(--fg-muted)]">
                {topic.subjects?.categories?.name ?? 'Curriculum'}
              </span>
            </div>

            <h2 className="font-display mt-4 text-3xl text-[var(--fg-primary)]">
              Understanding {topic.name}
            </h2>
            <p className="mt-3 text-sm leading-7 text-[var(--fg-secondary)]">
              {topic.summary}
            </p>
            <p className="mt-3 text-sm leading-7 text-[var(--fg-secondary)]">
              {domainGuide.studyFramework}
            </p>

            {intel?.wikipedia && (
              <div className="mt-5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-bronze)]">
                    Encyclopedic Knowledge Brief (Wikipedia Live API)
                  </span>
                  <a
                    href={intel.wikipedia.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--accent-primary)] hover:underline"
                  >
                    <span>Full Wikipedia Entry</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <div className="mt-3 flex flex-col gap-4 sm:flex-row">
                  {intel.wikipedia.thumbnailUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={intel.wikipedia.thumbnailUrl}
                      alt={intel.wikipedia.title}
                      loading="lazy"
                      className="h-32 w-32 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                    />
                  )}
                  <div>
                    <h3 className="font-semibold text-[var(--fg-primary)]">
                      {intel.wikipedia.title}
                    </h3>
                    {intel.wikipedia.description && (
                      <p className="font-mono text-[11px] text-[var(--fg-muted)]">
                        {intel.wikipedia.description}
                      </p>
                    )}
                    <p className="mt-2 text-xs leading-6 text-[var(--fg-secondary)]">
                      {intel.wikipedia.extract}
                    </p>
                    <div className="mt-3">
                      <TextToAudioPlayer
                        compact
                        title={`Wikipedia Brief: ${intel.wikipedia.title}`}
                        text={`${intel.wikipedia.title}. ${intel.wikipedia.extract}`}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {domainGuide.howToMaster.length > 0 && (
              <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-bronze)]">
                  How to Master This Subject
                </p>
                <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--fg-secondary)]">
                  {domainGuide.howToMaster.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ul>
              </div>
            )}

            {Boolean(topic.metadata && Object.keys(topic.metadata).length > 0) && (
              <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <p className="font-mono text-xs font-semibold uppercase text-[var(--fg-muted)]">
                  Verified Topic Record
                </p>
                <dl className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                  {Object.entries(topic.metadata).map(([k, v]) => (
                    <div key={k}>
                      <dt className="font-mono uppercase text-[10px] text-[var(--fg-muted)]">
                        {k.replace(/_/g, ' ')}
                      </dt>
                      <dd className="text-[var(--fg-primary)]">{String(v)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          <ConceptDiagram
            topicName={topic.name}
            subjectName={topic.subjects?.name}
            categoryName={topic.subjects?.categories?.name}
            difficulty={selectedLevel}
            howToMaster={domainGuide.howToMaster}
          />

          {renderVideosSection('Full Topic Lectures Feed')}

          {renderRssBriefingsSection()}

          <StudyToolkit
            topicSlug={topic.slug}
            topicName={topic.name}
            howToMaster={domainGuide.howToMaster}
            wikiExtract={intel?.wikipedia?.extract}
          />

          {/* Best Curated Reddit & ARETE Discussions + Authoritative References */}
          <div className="grid gap-6 md:grid-cols-2">
            <section className="arete-card rounded-2xl p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                  <MessageSquare className="h-4 w-4" />
                  <span>Best Reddit & Academy Discussions</span>
                </div>
                {intel?.redditTopSearchUrl && (
                  <a
                    href={intel.redditTopSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--accent-primary)] hover:underline"
                  >
                    <span>Top on Reddit</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <ul className="mt-4 space-y-3 text-xs">
                {(intel?.redditPosts ?? []).map((rp) => (
                  <li key={rp.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
                    <div className="flex items-center justify-between font-mono text-[10px] text-[var(--fg-muted)]">
                      <span className="text-[var(--accent-bronze)]">{rp.subreddit}</span>
                      <span>{rp.score} upvotes • {rp.numComments} comments</span>
                    </div>
                    <a
                      href={rp.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 font-semibold text-[var(--fg-primary)] hover:underline"
                    >
                      <span>{rp.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </li>
                ))}
                {domainGuide.subreddits.map((sub) => (
                  <li
                    key={sub.name}
                    className="rounded-xl border border-[var(--border-subtle)] p-3"
                  >
                    <a
                      href={sub.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--fg-primary)] hover:underline"
                    >
                      <span>{sub.name}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <p className="mt-1 text-[var(--fg-secondary)]">{sub.why}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href={`/community?c=${domainGuide.areteCommunitySlug}`}
                  className="rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)]"
                >
                  Discuss on ARETE / {domainGuide.areteCommunitySlug}
                </Link>
                <Link
                  href="/qa"
                  className="rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-xs font-medium"
                >
                  Ask in Q&A
                </Link>
              </div>
            </section>

            <section className="arete-card rounded-2xl p-6">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Primary References & Editorial Action
              </p>
              <ul className="mt-4 space-y-2.5 text-xs">
                {domainGuide.references.map((ref) => (
                  <li key={ref.url} className="rounded-xl border border-[var(--border-subtle)] p-3">
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[var(--fg-primary)] hover:underline"
                    >
                      <span>{ref.title}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <p className="mt-0.5 text-[var(--fg-muted)]">{ref.publisher}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-bronze)] hover:underline"
                >
                  <span>Editors: Write full 17-section lesson in Admin Studio →</span>
                </Link>
              </div>
            </section>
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
          <ConceptDiagram
            topicName={topic.name}
            subjectName={topic.subjects?.name}
            categoryName={topic.subjects?.categories?.name}
            difficulty={selectedLevel}
            howToMaster={domainGuide.howToMaster}
          />

          {renderVideosSection('Section 14 • Full Topic Lectures')}

          {renderRssBriefingsSection()}

          <StudyToolkit
            topicSlug={topic.slug}
            topicName={topic.name}
            howToMaster={domainGuide.howToMaster}
            wikiExtract={intel?.wikipedia?.extract}
          />

          <div className="grid gap-6 md:grid-cols-2">
            <section className="arete-card rounded-2xl p-6">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
                Section 13 & Best Reddit Communities
              </p>
              <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">
                Further Reading & Discussions
              </h2>
              <ul className="mt-4 space-y-3">
                {readings.map((res) => (
                  <li key={res.id} className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                      <BookOpen className="h-3.5 w-3.5" />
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
                {domainGuide.subreddits.map((sub) => (
                  <li key={sub.name} className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Curated Reddit Community</span>
                    </div>
                    <a
                      href={sub.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 font-mono font-semibold text-[var(--fg-primary)] hover:underline"
                    >
                      <span>{sub.name}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <p className="mt-1 text-[var(--fg-secondary)]">{sub.why}</p>
                  </li>
                ))}
              </ul>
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
