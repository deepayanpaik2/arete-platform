'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Clock,
  Filter,
  Search,
} from 'lucide-react';
import type { KnowledgeCatalogResult } from '@/lib/queries/knowledge';

export function LibraryBrowser({ catalog }: { catalog: KnowledgeCatalogResult }) {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get('category') ?? '';

  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState<'all' | 'core' | 'india' | 'sports'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | 'beginner' | 'intermediate' | 'advanced'>('all');
  const [sortBy, setSortBy] = useState<'order' | 'alpha' | 'subjects'>('order');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (initialCategory) {
      initial[initialCategory] = true;
    } else if (catalog.categories[0]) {
      initial[catalog.categories[0].slug] = true;
    }
    return initial;
  });

  const filteredCategories = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = catalog.categories
      .filter((c) => (domainFilter === 'all' ? true : c.domain_group === domainFilter))
      .filter((c) => (initialCategory && !q ? c.slug === initialCategory || expandedCategories[c.slug] || true : true))
      .map((cat) => {
        const matchingSubjects = cat.subjects
          .map((sub) => {
            const matchingTopics = sub.topics.filter((t) => {
              const diffMatch =
                difficultyFilter === 'all' || t.difficulty === difficultyFilter;
              const textMatch =
                !q ||
                t.name.toLowerCase().includes(q) ||
                t.summary.toLowerCase().includes(q) ||
                sub.name.toLowerCase().includes(q) ||
                cat.name.toLowerCase().includes(q);
              return diffMatch && textMatch;
            });
            return { ...sub, topics: matchingTopics };
          })
          .filter((sub) => sub.topics.length > 0 || (!q && difficultyFilter === 'all'));

        return { ...cat, subjects: matchingSubjects };
      })
      .filter((cat) => cat.subjects.length > 0);

    if (sortBy === 'alpha') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'subjects') {
      list.sort((a, b) => b.subjects.length - a.subjects.length);
    }

    return list;
  }, [catalog.categories, domainFilter, difficultyFilter, query, sortBy, initialCategory, expandedCategories]);

  function toggleCategory(slug: string) {
    setExpandedCategories((prev) => ({ ...prev, [slug]: !prev[slug] }));
  }

  return (
    <div className="space-y-6">
      {/* Filter & Search Bar */}
      <div className="arete-card rounded-2xl p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter categories, subjects, states, or sports..."
              aria-label="Filter knowledge library"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2.5 pl-9 pr-3 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-muted)]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value as typeof domainFilter)}
              aria-label="Filter by curriculum domain"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--fg-primary)]"
            >
              <option value="all">All Domains ({catalog.categories.length})</option>
              <option value="core">Core Academy (A–AM)</option>
              <option value="india">India Knowledge Programme</option>
              <option value="sports">Sports Knowledge</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as typeof difficultyFilter)}
              aria-label="Filter by difficulty"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--fg-primary)]"
            >
              <option value="all">All Levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort categories"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm text-[var(--fg-primary)]"
            >
              <option value="order">Curriculum Order</option>
              <option value="alpha">A → Z</option>
              <option value="subjects">Most Subjects</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5" />
            <span>
              Showing <strong>{filteredCategories.length}</strong> categories
            </span>
          </div>
          {initialCategory && (
            <Link href="/library" className="text-[var(--accent-bronze)] hover:underline">
              Clear category highlight
            </Link>
          )}
        </div>
      </div>

      {/* Expandable Category -> Subject -> Topic Hierarchy */}
      {filteredCategories.length === 0 ? (
        <div className="arete-card rounded-2xl p-10 text-center">
          <p className="font-display text-2xl text-[var(--fg-primary)]">No matching topics found</p>
          <p className="mt-2 text-sm text-[var(--fg-secondary)]">
            Try clearing your filter or searching across all knowledge domains.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredCategories.map((cat) => {
            const isOpen =
              Boolean(query.trim()) ||
              Boolean(expandedCategories[cat.slug]) ||
              initialCategory === cat.slug;

            return (
              <section
                key={cat.slug}
                className="arete-card overflow-hidden rounded-2xl"
              >
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.slug)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 p-5 text-left transition hover:bg-[var(--bg-elevated)]"
                >
                  <div className="flex items-start gap-4">
                    <span
                      className="mt-0.5 inline-flex h-10 min-w-10 items-center justify-center rounded-xl px-2 font-mono text-xs font-bold text-white"
                      style={{ backgroundColor: cat.accent_color }}
                    >
                      {cat.code}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-2xl text-[var(--fg-primary)]">
                          {cat.name}
                        </h2>
                        <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                          {cat.domain_group}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--fg-secondary)]">
                        {cat.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="hidden sm:inline font-mono text-xs text-[var(--fg-muted)]">
                      {cat.subjects.length} subjects
                    </span>
                    {isOpen ? (
                      <ChevronDown className="h-5 w-5 text-[var(--fg-muted)]" />
                    ) : (
                      <ChevronRight className="h-5 w-5 text-[var(--fg-muted)]" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
                    <div className="grid gap-4 md:grid-cols-2">
                      {cat.subjects.map((sub) => (
                        <div
                          key={sub.slug}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                        >
                          <h3 className="text-sm font-semibold text-[var(--fg-primary)]">
                            {sub.name}
                          </h3>
                          <p className="mt-1 text-xs text-[var(--fg-muted)]">{sub.description}</p>

                          <ul className="mt-3 space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                            {sub.topics.map((topic) => (
                              <li key={topic.slug}>
                                <Link
                                  href={`/learn/${topic.slug}`}
                                  className="group flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition hover:bg-[var(--bg-muted)]"
                                >
                                  <span className="font-medium text-[var(--fg-primary)] group-hover:text-[var(--accent-bronze)]">
                                    {topic.name}
                                  </span>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--fg-muted)]">
                                      <Clock className="h-3 w-3" />
                                      {topic.estimated_minutes}m
                                    </span>
                                    <span className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[10px] capitalize text-[var(--fg-secondary)]">
                                      {topic.difficulty}
                                    </span>
                                    <ArrowRight className="h-3 w-3 text-[var(--fg-muted)] group-hover:translate-x-0.5" />
                                  </div>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
