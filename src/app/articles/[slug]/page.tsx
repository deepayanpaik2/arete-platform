import React, { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExternalLink, History, ShieldCheck } from 'lucide-react';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { FEATURED_ARTICLES, type SeedKnowledgeArticle } from '@/data/featured-lessons';

async function ArticleContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = createSupabasePublicClient();

  let article: SeedKnowledgeArticle | null = null;
  let revisions: Array<{ version_number: number; change_summary: string; created_at: string }> = [];

  if (supabase) {
    const { data } = await supabase
      .from('knowledge_articles')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();

    if (data) {
      article = data as unknown as SeedKnowledgeArticle;
      const { data: revs } = await supabase
        .from('article_revisions')
        .select('version_number, change_summary, created_at')
        .eq('article_id', data.id)
        .order('version_number', { ascending: false });
      revisions = revs ?? [];
    }
  }

  if (!article) {
    article = FEATURED_ARTICLES.find((a) => a.slug === slug) ?? null;
  }

  if (!article) notFound();

  return (
    <>
      <header className="mt-4 border-b border-[var(--border-subtle)] pb-6">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-bronze-soft)] px-2.5 py-0.5 uppercase text-[var(--accent-bronze)]">
            <ShieldCheck className="h-3.5 w-3.5" />
            {article.temporal_status}
          </span>
          {article.jurisdiction && (
            <span className="rounded bg-[var(--bg-muted)] px-2.5 py-0.5 text-[var(--fg-secondary)]">
              Jurisdiction: {article.jurisdiction}
            </span>
          )}
          {article.last_verified_at && (
            <span className="text-[var(--fg-muted)]">
              Last Verified: {new Date(article.last_verified_at).toLocaleDateString()}
            </span>
          )}
        </div>

        <h1 className="font-display mt-3 text-4xl text-[var(--fg-primary)] sm:text-5xl">
          {article.title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--fg-secondary)]">{article.summary}</p>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          {article.body_sections.map((sec, i) => (
            <section key={i} className="arete-card rounded-2xl p-6">
              <h2 className="font-display text-2xl text-[var(--fg-primary)]">{sec.heading}</h2>
              <p className="mt-3 text-sm leading-7 text-[var(--fg-secondary)]">{sec.content}</p>
              {sec.table && (
                <div className="mt-4 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[var(--bg-muted)] font-mono uppercase text-[var(--fg-primary)]">
                      <tr>
                        {sec.table.headers.map((h) => (
                          <th key={h} className="px-3 py-2.5">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {sec.table.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-2.5 text-[var(--fg-secondary)]">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}

          {article.footnotes.length > 0 && (
            <section className="arete-card rounded-2xl p-6">
              <h2 className="font-display text-2xl text-[var(--fg-primary)]">
                References & Footnotes
              </h2>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs text-[var(--fg-secondary)]">
                {article.footnotes.map((fn) => (
                  <li key={fn.number}>
                    <span>{fn.text}</span>
                    {fn.url && (
                      <a
                        href={fn.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-1.5 inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                      >
                        Source <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <aside className="space-y-6 lg:col-span-4">
          {Object.keys(article.infobox).length > 0 && (
            <div className="arete-card rounded-2xl p-5">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-bronze)]">
                Encyclopedic Summary
              </p>
              <dl className="mt-3 divide-y divide-[var(--border-subtle)] text-xs">
                {Object.entries(article.infobox).map(([k, v]) => (
                  <div key={k} className="py-2">
                    <dt className="font-semibold text-[var(--fg-primary)]">{k}</dt>
                    <dd className="mt-0.5 text-[var(--fg-secondary)]">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="arete-card rounded-2xl p-5">
            <div className="flex items-center gap-2 font-mono text-xs uppercase text-[var(--fg-muted)]">
              <History className="h-3.5 w-3.5" />
              <span>Revision History</span>
            </div>
            {revisions.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--fg-secondary)]">
                Version 1.0 — Verified editorial baseline. Only authorized editors may modify
                official articles.
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs">
                {revisions.map((r) => (
                  <li key={r.version_number} className="border-l-2 border-[var(--border-strong)] pl-2.5">
                    <p className="font-mono font-semibold">v{r.version_number}</p>
                    <p className="text-[var(--fg-secondary)]">{r.change_summary}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}

export default function ArticleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Link href="/articles" className="font-mono text-xs text-[var(--fg-muted)] hover:underline">
        ← Back to Verified Articles
      </Link>
      <Suspense fallback={<div className="mt-6 h-96 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />}>
        <ArticleContent params={params} />
      </Suspense>
    </div>
  );
}
