import React from 'react';
import Link from 'next/link';
import { ArrowRight, BookMarked, CalendarClock, Landmark, MapPin, Scale } from 'lucide-react';
import { getKnowledgeCatalog } from '@/lib/queries/knowledge';
import { INDIAN_STATES, INDIAN_UNION_TERRITORIES } from '@/data/curriculum-taxonomy';
import { DatabaseStatusBanner } from '@/components/ui/DatabaseStatusBanner';

export const metadata = {
  title: 'India Knowledge Programme',
  description:
    'Comprehensive study of Indian History, Constitution, Politics, 28 States & 8 Union Territories, West Bengal, Odisha, and Date-Aware Current Affairs.',
};

export default async function IndiaProgrammePage() {
  const catalog = await getKnowledgeCatalog('india');

  const historyCat = catalog.categories.find((c) => c.slug === 'india-history');
  const constitutionCat = catalog.categories.find((c) => c.slug === 'india-constitution-and-politics');
  const wbCat = catalog.categories.find((c) => c.slug === 'west-bengal-special-programme');
  const odCat = catalog.categories.find((c) => c.slug === 'odisha-special-programme');
  const caCat = catalog.categories.find((c) => c.slug === 'date-aware-current-affairs');

  return (
    <div>
      <DatabaseStatusBanner isLiveDatabase={catalog.isLiveDatabase} />

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <header className="border-b border-[var(--border-subtle)] pb-8">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
            Comprehensive National & Regional Curriculum
          </p>
          <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)] sm:text-5xl">
            India Knowledge Programme
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--fg-secondary)]">
            Evidence-based, strictly non-partisan scholarship across Indian History, Constitutional
            Law & Governance, Political Parties, all 28 States and 8 Union Territories, dedicated
            West Bengal & Odisha Special Programmes, and Date-Aware Current Affairs.
          </p>
        </header>

        {/* Special Regional Spotlights: West Bengal & Odisha */}
        <section className="mt-10 grid gap-6 lg:grid-cols-2">
          {[
            { cat: wbCat, badge: 'Special Programme • East India' },
            { cat: odCat, badge: 'Special Programme • Kalinga & Modern Odisha' },
          ].map(
            ({ cat, badge }) =>
              cat && (
                <div key={cat.slug} className="arete-card rounded-2xl p-6 sm:p-7">
                  <div className="flex items-center gap-2 font-mono text-xs uppercase text-[var(--accent-bronze)]">
                    <BookMarked className="h-4 w-4" />
                    <span>{badge}</span>
                  </div>
                  <h2 className="font-display mt-2 text-3xl text-[var(--fg-primary)]">{cat.name}</h2>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--fg-secondary)]">
                    {cat.description}
                  </p>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {cat.subjects.flatMap((s) => s.topics).map((topic) => (
                      <Link
                        key={topic.slug}
                        href={`/learn/${topic.slug}`}
                        className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs font-medium hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]"
                      >
                        <span className="truncate">{topic.name}</span>
                        <ArrowRight className="h-3 w-3 shrink-0 text-[var(--fg-muted)]" />
                      </Link>
                    ))}
                  </div>
                </div>
              )
          )}
        </section>

        {/* Indian History & Constitution */}
        <section className="mt-10 grid gap-6 lg:grid-cols-2">
          {[
            { cat: historyCat, icon: Landmark },
            { cat: constitutionCat, icon: Scale },
          ].map(
            ({ cat, icon: Icon }) =>
              cat && (
                <div key={cat.slug} className="arete-card rounded-2xl p-6">
                  <div className="flex items-center gap-2 text-[var(--accent-primary)]">
                    <Icon className="h-4 w-4" />
                    <h2 className="font-display text-2xl text-[var(--fg-primary)]">{cat.name}</h2>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--fg-secondary)]">{cat.description}</p>
                  <div className="mt-4 space-y-4">
                    {cat.subjects.map((sub) => (
                      <div key={sub.slug}>
                        <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                          {sub.name}
                        </h3>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {sub.topics.map((t) => (
                            <Link
                              key={t.slug}
                              href={`/learn/${t.slug}`}
                              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium hover:border-[var(--accent-bronze)]"
                            >
                              {t.name}
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
          )}
        </section>

        {/* Date-Aware Current Affairs */}
        {caCat && (
          <section className="arete-card mt-10 rounded-2xl p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs uppercase text-[var(--accent-bronze)]">
                  <CalendarClock className="h-4 w-4" />
                  <span>Temporal Verification Protocol</span>
                </div>
                <h2 className="font-display mt-1 text-3xl text-[var(--fg-primary)]">
                  {caCat.name}
                </h2>
                <p className="mt-1 text-xs text-[var(--fg-secondary)]">
                  Every time-sensitive brief explicitly tracks original publication date, last
                  verified date, jurisdiction, primary sources, and current vs. historical status.
                </p>
              </div>
              <Link
                href="/articles"
                className="rounded-xl border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold hover:bg-[var(--bg-muted)]"
              >
                View Verified Briefs →
              </Link>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {caCat.subjects.flatMap((s) => s.topics).map((t) => (
                <Link
                  key={t.slug}
                  href={`/learn/${t.slug}`}
                  className="rounded-xl border border-[var(--border-subtle)] p-4 hover:border-[var(--border-strong)]"
                >
                  <p className="text-sm font-semibold text-[var(--fg-primary)]">{t.name}</p>
                  <p className="mt-1 text-xs text-[var(--fg-secondary)]">{t.summary}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* All 28 States */}
        <section className="mt-12">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4">
            <MapPin className="h-5 w-5 text-[var(--accent-bronze)]" />
            <h2 className="font-display text-3xl text-[var(--fg-primary)]">
              All 28 States of India
            </h2>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {INDIAN_STATES.map((st) => {
              const slug = `state-${st.name
                .toLowerCase()
                .replace(/&/g, 'and')
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '')}`;
              return (
                <Link
                  key={st.name}
                  href={`/learn/${slug}`}
                  className="arete-card rounded-xl p-4"
                >
                  <p className="font-semibold text-[var(--fg-primary)]">{st.name}</p>
                  <p className="mt-1 font-mono text-[11px] text-[var(--fg-muted)]">
                    Capital: {st.capital}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--fg-secondary)]">
                    {st.region} • Formed {st.formed}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        {/* All 8 Union Territories */}
        <section className="mt-12">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4">
            <MapPin className="h-5 w-5 text-[var(--accent-primary)]" />
            <h2 className="font-display text-3xl text-[var(--fg-primary)]">
              All 8 Union Territories of India
            </h2>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {INDIAN_UNION_TERRITORIES.map((ut) => {
              const slug = `ut-${ut.name
                .toLowerCase()
                .replace(/&/g, 'and')
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '')}`;
              return (
                <Link
                  key={ut.name}
                  href={`/learn/${slug}`}
                  className="arete-card rounded-xl p-4"
                >
                  <p className="font-semibold text-[var(--fg-primary)]">{ut.name}</p>
                  <p className="mt-1 font-mono text-[11px] text-[var(--fg-muted)]">
                    HQ: {ut.capital}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--fg-secondary)]">{ut.region}</p>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
