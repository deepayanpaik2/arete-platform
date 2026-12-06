import React from 'react';
import Link from 'next/link';
import { BookOpenCheck, Calendar, ShieldCheck } from 'lucide-react';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { FEATURED_ARTICLES } from '@/data/featured-lessons';
import { DatabaseStatusBanner } from '@/components/ui/DatabaseStatusBanner';
import { isSupabaseConfigured } from '@/lib/env';

export const metadata = {
  title: 'Verified Knowledge Articles',
};

export default async function ArticlesIndexPage() {
  const supabase = createSupabasePublicClient();
  let articles = FEATURED_ARTICLES.map((a) => ({
    slug: a.slug,
    title: a.title,
    summary: a.summary,
    temporal_status: a.temporal_status,
    jurisdiction: a.jurisdiction,
    last_verified_at: a.last_verified_at,
  }));
  let isLive = false;

  if (supabase) {
    const { data } = await supabase
      .from('knowledge_articles')
      .select('slug, title, summary, temporal_status, jurisdiction, last_verified_at')
      .eq('status', 'published')
      .order('updated_at', { ascending: false });

    if (data && data.length > 0) {
      articles = data;
      isLive = true;
    }
  }

  return (
    <div>
      <DatabaseStatusBanner isLiveDatabase={isLive || isSupabaseConfigured()} />
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <header className="border-b border-[var(--border-subtle)] pb-6">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
            <BookOpenCheck className="h-4 w-4" />
            <span>Encyclopedic Reference System</span>
          </div>
          <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)] sm:text-5xl">
            Verified Knowledge Articles
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-[var(--fg-secondary)]">
            Editor-reviewed encyclopedic articles with structured tables, footnotes, revision
            tracking, and temporal verification dates—strictly separated from community forum posts.
          </p>
        </header>

        <div className="mt-8 space-y-4">
          {articles.map((art) => (
            <Link
              key={art.slug}
              href={`/articles/${art.slug}`}
              className="arete-card block rounded-2xl p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-bronze-soft)] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                  <ShieldCheck className="h-3 w-3" />
                  {art.temporal_status}
                </span>
                {art.last_verified_at && (
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-[var(--fg-muted)]">
                    <Calendar className="h-3.5 w-3.5" />
                    Verified {new Date(art.last_verified_at).toLocaleDateString()}
                  </span>
                )}
              </div>
              <h2 className="font-display mt-3 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                {art.title}
              </h2>
              <p className="mt-2 text-sm text-[var(--fg-secondary)]">{art.summary}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
