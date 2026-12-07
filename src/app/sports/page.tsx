import React from 'react';
import Link from 'next/link';
import { ArrowRight, Info, Trophy } from 'lucide-react';
import { getKnowledgeCatalog } from '@/lib/queries/knowledge';
import { SPORTS_LIST } from '@/data/curriculum-taxonomy';
import { DatabaseStatusBanner } from '@/components/ui/DatabaseStatusBanner';

export const metadata = {
  title: 'Sports Knowledge Library',
  description: 'Rules, history, terminology, strategy, competitions, and records across 28 sports.',
};

export default async function SportsPage() {
  const catalog = await getKnowledgeCatalog('sports');

  return (
    <div>
      <DatabaseStatusBanner isLiveDatabase={catalog.isLiveDatabase} />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <header className="border-b border-[var(--border-subtle)] pb-8">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-crimson)]">
            <Trophy className="h-4 w-4" />
            <span>28 Sporting Disciplines</span>
          </div>
          <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)] sm:text-5xl">
            Sports Knowledge Library
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--fg-secondary)]">
            Understand the official laws, tactical systems, terminology, premier competitions, and
            historical milestones across 28 global sports—starting with Cricket, Football, Chess,
            Athletics, and Olympic/Paralympic disciplines.
          </p>

          <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs text-[var(--fg-secondary)]">
            <Info className="h-4 w-4 text-[var(--accent-bronze)]" />
            <span>
              Live scores and real-time match statistics are optional external data-provider
              integrations and are not simulated.
            </span>
          </div>
        </header>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {SPORTS_LIST.map((sport, idx) => {
            const slug = `sport-${sport
              .toLowerCase()
              .replace(/&/g, 'and')
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '')}`;
            return (
              <Link
                key={sport}
                href={`/learn/${slug}`}
                className="arete-card group flex flex-col justify-between rounded-xl p-5"
              >
                <div>
                  <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                    SP-{String(idx + 1).padStart(2, '0')}
                  </span>
                  <h2 className="mt-1 text-lg font-semibold text-[var(--fg-primary)] group-hover:text-[var(--accent-bronze)]">
                    {sport}
                  </h2>
                  <p className="mt-1.5 text-xs text-[var(--fg-secondary)]">
                    Rules, history, terminology, strategy & records.
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)]">
                  <span>Open guide</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
