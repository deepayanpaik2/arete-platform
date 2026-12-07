"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Filter,
  Layers,
  Search,
} from "lucide-react";

export interface LibraryTopic {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  difficulty: "beginner" | "intermediate" | "advanced";
  position: number;
}

export interface LibrarySubject {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  position: number;
  cross_listed?: boolean;
  topics: LibraryTopic[];
}

export interface LibraryCategory {
  id: string;
  code: string;
  slug: string;
  name: string;
  description: string | null;
  position: number;
  subjects: LibrarySubject[];
}

export interface LibraryPath {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  difficulty: string;
}

export function LibraryBrowser({
  categories,
  learningPaths,
}: {
  categories: LibraryCategory[];
  learningPaths: LibraryPath[];
}) {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") ?? "";

  const [query, setQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState<"all" | "core" | "india" | "sports">("all");
  const [difficultyFilter, setDifficultyFilter] = useState<"all" | "beginner" | "intermediate" | "advanced">("all");
  const [sortBy, setSortBy] = useState<"order" | "alpha" | "subjects">("order");
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    if (initialCategory) init[initialCategory] = true;
    else if (categories[0]) init[categories[0].slug] = true;
    return init;
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    const list = categories
      .filter((c) => {
        if (domainFilter === "india") return c.code === "AN";
        if (domainFilter === "sports") return c.code === "AO";
        if (domainFilter === "core") return c.code !== "AN" && c.code !== "AO";
        return true;
      })
      .map((cat) => {
        const subjects = cat.subjects
          .map((sub) => {
            const topics = sub.topics.filter((t) => {
              const diffOk = difficultyFilter === "all" || t.difficulty === difficultyFilter;
              const textOk =
                !q ||
                t.title.toLowerCase().includes(q) ||
                (t.summary ?? "").toLowerCase().includes(q) ||
                sub.name.toLowerCase().includes(q) ||
                cat.name.toLowerCase().includes(q);
              return diffOk && textOk;
            });
            return { ...sub, topics };
          })
          .filter((sub) => sub.topics.length > 0 || (!q && difficultyFilter === "all"));
        return { ...cat, subjects };
      })
      .filter((cat) => cat.subjects.length > 0);

    if (sortBy === "alpha") list.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === "subjects") list.sort((a, b) => b.subjects.length - a.subjects.length);

    return list;
  }, [categories, domainFilter, difficultyFilter, query, sortBy]);

  return (
    <div className="space-y-8">
      {learningPaths.length > 0 && (
        <section>
          <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[var(--accent-bronze)]">
            <Layers className="h-3.5 w-3.5" />
            <span>Guided Learning Paths</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {learningPaths.map((p) => (
              <Link key={p.id} href={`/paths/${p.slug}`} className="arete-card rounded-xl p-4">
                <p className="font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                  {p.difficulty}
                </p>
                <p className="mt-1 text-sm font-semibold text-[var(--fg-primary)]">{p.title}</p>
                <p className="mt-1 line-clamp-2 text-xs text-[var(--fg-secondary)]">
                  {p.description}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Search & Filter Controls */}
      <div className="arete-card rounded-2xl p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter categories, subjects, topics, states, or sports..."
              aria-label="Filter knowledge library"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2.5 pl-9 pr-3 text-sm text-[var(--fg-primary)]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value as typeof domainFilter)}
              aria-label="Filter by domain"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm"
            >
              <option value="all">All Categories ({categories.length})</option>
              <option value="core">Core Academy (A–AM)</option>
              <option value="india">India Programme (AN)</option>
              <option value="sports">Sports Knowledge (AO)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as typeof difficultyFilter)}
              aria-label="Filter by difficulty"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm"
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
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-sm"
            >
              <option value="order">Curriculum Order</option>
              <option value="alpha">A → Z</option>
              <option value="subjects">Most Subjects</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5" />
            Showing <strong>{filtered.length}</strong> categories
          </span>
          {initialCategory && (
            <Link href="/library" className="text-[var(--accent-bronze)] hover:underline">
              Clear category highlight
            </Link>
          )}
        </div>
      </div>

      {/* Expandable Category -> Subject -> Topic Hierarchy */}
      {filtered.length === 0 ? (
        <div className="arete-card rounded-2xl p-10 text-center">
          <p className="font-display text-2xl text-[var(--fg-primary)]">No matching topics</p>
          <p className="mt-2 text-sm text-[var(--fg-secondary)]">
            Try clearing your filter or searching across the full catalog.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((cat) => {
            const isOpen =
              Boolean(query.trim()) ||
              Boolean(expanded[cat.slug]) ||
              initialCategory === cat.slug;

            return (
              <section key={cat.id} className="arete-card overflow-hidden rounded-2xl">
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => ({ ...prev, [cat.slug]: !prev[cat.slug] }))}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 p-5 text-left transition hover:bg-[var(--bg-elevated)]"
                >
                  <div className="flex items-start gap-4">
                    <span className="mt-0.5 inline-flex h-10 min-w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)] px-2 font-mono text-xs font-bold text-[var(--accent-primary-fg)]">
                      {cat.code}
                    </span>
                    <div>
                      <h2 className="font-display text-2xl text-[var(--fg-primary)]">{cat.name}</h2>
                      {cat.description && (
                        <p className="mt-1 text-xs leading-relaxed text-[var(--fg-secondary)]">
                          {cat.description}
                        </p>
                      )}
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
                          key={`${cat.id}-${sub.id}`}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-[var(--fg-primary)]">
                              {sub.name}
                            </h3>
                            {sub.cross_listed && (
                              <span className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--fg-muted)]">
                                Cross-listed
                              </span>
                            )}
                          </div>
                          {sub.description && (
                            <p className="mt-1 text-xs text-[var(--fg-muted)]">{sub.description}</p>
                          )}

                          {sub.topics.length === 0 ? (
                            <p className="mt-3 border-t border-[var(--border-subtle)] pt-2 text-xs text-[var(--fg-muted)]">
                              Topics awaiting publication in this subject.
                            </p>
                          ) : (
                            <ul className="mt-3 space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                              {sub.topics.map((topic) => (
                                <li key={topic.id}>
                                  <Link
                                    href={`/topics/${topic.slug}`}
                                    className="group flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs transition hover:bg-[var(--bg-muted)]"
                                  >
                                    <span className="font-medium text-[var(--fg-primary)] group-hover:text-[var(--accent-bronze)]">
                                      {topic.title}
                                    </span>
                                    <span className="flex items-center gap-2 shrink-0">
                                      <span className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[10px] capitalize text-[var(--fg-secondary)]">
                                        {topic.difficulty}
                                      </span>
                                      <ArrowRight className="h-3 w-3 text-[var(--fg-muted)] group-hover:translate-x-0.5" />
                                    </span>
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          )}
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
