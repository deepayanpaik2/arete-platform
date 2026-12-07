'use client';

import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Calendar,
  ExternalLink,
  RefreshCw,
  Rss,
  Sparkles,
} from 'lucide-react';
import type { LiveRssArticle, RssVertical } from '@/lib/rss';
import { TextToAudioPlayer } from '@/components/audio/TextToAudioPlayer';

const VERTICAL_TABS: Array<{ id: RssVertical; label: string }> = [
  { id: 'all', label: 'All Disciplines' },
  { id: 'india', label: 'India & Governance' },
  { id: 'philosophy', label: 'Philosophy & Mind' },
  { id: 'science', label: 'Science' },
  { id: 'tech', label: 'Tech & AI' },
  { id: 'finance', label: 'Economics & Finance' },
  { id: 'health', label: 'Health & Body' },
  { id: 'history', label: 'World & History' },
  { id: 'sports', label: 'Sports' },
];

export function RssLiveFeedSection() {
  const [vertical, setVertical] = useState<RssVertical>('all');
  const [articles, setArticles] = useState<LiveRssArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [readerMap, setReaderMap] = useState<
    Record<string, { paragraphs: string[]; detailedText: string; wordCount: number; readMinutes: number }>
  >({});
  const [loadingReaderId, setLoadingReaderId] = useState<string | null>(null);

  async function loadFeeds(targetVertical: RssVertical) {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/rss?vertical=${encodeURIComponent(targetVertical)}&limit=15`
      );
      if (res.ok) {
        const json = await res.json();
        setArticles(json.articles ?? []);
      }
    } catch {
      // keep previous articles on transient error
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadFeeds(vertical);
  }, [vertical]);

  async function toggleReadFull(art: LiveRssArticle) {
    if (expandedId === art.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(art.id);
    if (!readerMap[art.id]) {
      setLoadingReaderId(art.id);
      try {
        const res = await fetch(
          `/api/rss?mode=article&url=${encodeURIComponent(art.link)}`
        );
        if (res.ok) {
          const full = await res.json();
          if (full?.paragraphs?.length) {
            setReaderMap((prev) => ({ ...prev, [art.id]: full }));
          }
        }
      } catch {
        // fallback cleanly to feed paragraphs
      } finally {
        setLoadingReaderId(null);
      }
    }
  }

  return (
    <section className="mt-12 border-t border-[var(--border-subtle)] pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
            <Rss className="h-4 w-4" />
            <span>Live Curated RSS Intelligence</span>
          </div>
          <h2 className="font-display mt-2 text-3xl text-[var(--fg-primary)] sm:text-4xl">
            Detailed Briefings &amp; Audio Reader
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--fg-secondary)]">
            Full multi-paragraph briefings aggregated live from authoritative journalism and research RSS feeds—expand any piece for full reader mode or listen with integrated Text-to-Audio.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadFeeds(vertical)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)] transition hover:bg-[var(--bg-muted)]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Live Feeds</span>
        </button>
      </div>

      {/* Discipline Filter Pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        {VERTICAL_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setVertical(tab.id)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              vertical === tab.id
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && articles.length === 0 ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-44 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] animate-pulse"
            />
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--fg-muted)]">
          No live articles returned for this filter right now. Try selecting All Disciplines or refreshing.
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          {articles.map((art) => {
            const isExpanded = expandedId === art.id;
            const fullReader = readerMap[art.id];
            const activeParagraphs = fullReader?.paragraphs ?? art.paragraphs;
            const activeText = fullReader?.detailedText ?? art.detailedText;
            const readMins = fullReader?.readMinutes ?? art.readMinutes;
            const words = fullReader?.wordCount ?? art.wordCount;

            return (
              <article
                key={art.id}
                className="arete-card animate-editorial-in rounded-2xl p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[var(--fg-muted)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[var(--accent-bronze-soft)] px-2 py-0.5 font-semibold uppercase text-[var(--accent-bronze)]">
                      {art.sourceName}
                    </span>
                    <span className="uppercase">{art.vertical}</span>
                    <span>•</span>
                    <span>
                      {readMins} min read ({words} words)
                    </span>
                  </div>
                  {art.publishedAt && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {new Date(art.publishedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>

                <h3 className="font-display mt-3 text-2xl text-[var(--fg-primary)]">
                  {art.title}
                </h3>

                {!isExpanded ? (
                  <p className="mt-2 text-sm leading-relaxed text-[var(--fg-secondary)]">
                    {art.summary}
                  </p>
                ) : (
                  <div className="mt-4 space-y-4 border-t border-[var(--border-subtle)] pt-4">
                    <TextToAudioPlayer
                      title={art.title}
                      text={`${art.title}. ${activeText}`}
                    />
                    {loadingReaderId === art.id && (
                      <p className="inline-flex items-center gap-1.5 font-mono text-xs text-[var(--accent-bronze)]">
                        <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                        Extracting full readable text from publisher...
                      </p>
                    )}
                    <div className="space-y-3.5 text-sm leading-7 text-[var(--fg-secondary)]">
                      {activeParagraphs.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void toggleReadFull(art)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition hover:opacity-90"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>
                      {isExpanded ? 'Collapse Reader' : 'Read Full Detailed Brief + Audio'}
                    </span>
                  </button>

                  {!isExpanded && (
                    <div className="min-w-[260px] flex-1">
                      <TextToAudioPlayer
                        compact
                        title={art.title}
                        text={`${art.title}. ${activeText}`}
                      />
                    </div>
                  )}

                  <a
                    href={art.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    <span>Original Publisher</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
