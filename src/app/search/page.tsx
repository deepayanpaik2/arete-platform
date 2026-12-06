'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';

interface SearchResult {
  entity_type: string;
  entity_id: string;
  slug: string;
  title: string;
  snippet: string;
  rank: number;
}

const ENTITY_TYPES = [
  { value: 'all', label: 'All Knowledge' },
  { value: 'category', label: 'Categories' },
  { value: 'subject', label: 'Subjects' },
  { value: 'topic', label: 'Topics' },
  { value: 'lesson', label: 'Lessons' },
  { value: 'article', label: 'Articles' },
  { value: 'post', label: 'Community Posts' },
  { value: 'question', label: 'Q&A Questions' },
  { value: 'learning_path', label: 'Learning Paths' },
  { value: 'user', label: 'Scholars' },
];

function getHref(item: SearchResult): string {
  switch (item.entity_type) {
    case 'category':
      return `/library?category=${item.slug}`;
    case 'topic':
    case 'lesson':
      return `/learn/${item.slug}`;
    case 'article':
      return `/articles/${item.slug}`;
    case 'post':
      return `/community/post/${item.entity_id}`;
    case 'question':
      return `/qa?id=${item.entity_id}`;
    case 'user':
      return `/profile/${item.slug}`;
    default:
      return '/library';
  }
}

export default function GlobalSearchPage() {
  const [query, setQuery] = useState('');
  const [entityType, setEntityType] = useState('all');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    const timer = setTimeout(async () => {
      if (!trimmed) {
        setResults([]);
        return;
      }
      setLoading(true);
      const res = await fetch(
        `/api/search?q=${encodeURIComponent(trimmed)}&type=${encodeURIComponent(entityType)}`
      );
      if (res.ok) {
        const data = await res.json();
        setResults(data.results ?? []);
      }
      setLoading(false);
    }, 220);

    return () => clearTimeout(timer);
  }, [query, entityType]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="border-b border-[var(--border-subtle)] pb-6">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
          PostgreSQL Full-Text Search
        </p>
        <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)]">
          Search Across ARETE
        </h1>
      </header>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search logic, Constitution, West Bengal, Cricket, Stoicism..."
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] py-3 pl-10 pr-4 text-sm text-[var(--fg-primary)]"
          />
        </div>
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          aria-label="Filter search results by type"
          className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--fg-primary)]"
        >
          {ENTITY_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-8">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-[var(--bg-muted)] animate-pulse" />
            ))}
          </div>
        ) : !query.trim() ? (
          <div className="arete-card rounded-2xl p-8 text-center text-sm text-[var(--fg-secondary)]">
            Start typing to search across categories, subjects, topics, lessons, verified articles,
            community discussions, Q&A, learning paths, and public profiles.
          </div>
        ) : results.length === 0 ? (
          <div className="arete-card rounded-2xl p-8 text-center text-sm text-[var(--fg-secondary)]">
            No results matched &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <ul className="space-y-3">
            {results.map((r, idx) => (
              <li key={`${r.entity_type}-${r.entity_id}-${idx}`}>
                <Link href={getHref(r)} className="arete-card block rounded-xl p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-semibold text-[var(--fg-primary)]">{r.title}</h2>
                    <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                      {r.entity_type}
                    </span>
                  </div>
                  {r.snippet && (
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--fg-secondary)]">
                      {r.snippet}
                    </p>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
