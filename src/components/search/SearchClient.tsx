"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Compass, Search, Sparkles, X } from "lucide-react";
import { apiFetch, ClientApiError } from "@/lib/api-client";

interface SuggestItem {
  entity_type: "subject" | "topic";
  title: string;
  slug: string;
}

interface SearchResultItem {
  entity_type: string;
  id: string;
  slug?: string;
  title: string;
  snippet: string | null;
  rank: number;
}

const TYPE_OPTIONS = [
  { id: "", label: "All Results" },
  { id: "lesson", label: "Lessons" },
  { id: "topic", label: "Topics" },
  { id: "article", label: "Articles" },
  { id: "post", label: "Community Posts" },
  { id: "question", label: "Q&A" },
  { id: "current_affairs", label: "Current Affairs" },
  { id: "subject", label: "Subjects" },
  { id: "category", label: "Categories" },
  { id: "learning_path", label: "Learning Paths" },
  { id: "user", label: "Members" },
] as const;

const TYPE_LABEL: Record<string, string> = {
  lesson: "Lesson",
  topic: "Topic",
  article: "Encyclopedia Article",
  post: "Forum Post",
  question: "Q&A Question",
  current_affairs: "Current Affairs",
  category: "Category",
  subject: "Subject",
  learning_path: "Learning Path",
  path: "Learning Path",
  user: "Member Profile",
};

function resolveResultHref(item: SearchResultItem): string {
  const slugOrId = item.slug || item.id;
  switch (item.entity_type) {
    case "lesson":
      return `/learn/${item.id}`;
    case "topic":
      return `/topics/${slugOrId}`;
    case "article":
      return `/articles/${slugOrId}`;
    case "post":
      return `/community/post/${item.id}`;
    case "question":
      return `/qa/${item.id}`;
    case "current_affairs":
      return `/current-affairs#${item.id}`;
    case "category":
      return item.slug ? `/library?category=${encodeURIComponent(item.slug)}` : "/library";
    case "subject":
      return item.slug ? `/library?subject=${encodeURIComponent(item.slug)}` : "/library";
    case "learning_path":
    case "path":
      return `/paths/${slugOrId}`;
    case "user":
      return `/profile/${encodeURIComponent(item.slug || item.snippet || item.id)}`;
    default:
      return "/library";
  }
}

export function SearchClient({
  initialQuery,
  initialTypes,
}: {
  initialQuery: string;
  initialTypes: string;
}) {
  const router = useRouter();
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [selectedType, setSelectedType] = useState(initialTypes);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [suggestions, setSuggestions] = useState<SuggestItem[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);

  async function executeSearch(q: string, types: string, nextPage: number, append: boolean) {
    const trimmed = q.trim();
    if (!trimmed) {
      setResults([]);
      setHasMore(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      qs.set("q", trimmed);
      if (types) qs.set("types", types);
      qs.set("page", String(nextPage));
      qs.set("pageSize", "20");
      const res = await apiFetch<SearchResultItem[]>(`/api/search?${qs.toString()}`);
      setResults((prev) => (append ? [...prev, ...res.data] : res.data));
      setHasMore(Boolean(res.meta?.hasMore));
      setPage(nextPage);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Search request failed.");
    } finally {
      setLoading(false);
    }
  }

  // Run initial search when URL already has ?q=...
  useEffect(() => {
    if (initialQuery.trim()) {
      void executeSearch(initialQuery, initialTypes, 1, false);
    }
  }, [initialQuery, initialTypes]);

  // Debounced typeahead suggest
  useEffect(() => {
    const trimmed = queryInput.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const handle = window.setTimeout(async () => {
      try {
        const res = await apiFetch<SuggestItem[]>(
          `/api/search/suggest?q=${encodeURIComponent(trimmed)}`
        );
        setSuggestions(res.data ?? []);
      } catch {
        setSuggestions([]);
      }
    }, 200);
    return () => window.clearTimeout(handle);
  }, [queryInput]);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = queryInput.trim();
    setSuggestOpen(false);
    setActiveQuery(trimmed);
    const qs = new URLSearchParams();
    if (trimmed) qs.set("q", trimmed);
    if (selectedType) qs.set("types", selectedType);
    router.replace(qs.toString() ? `/search?${qs.toString()}` : "/search", { scroll: false });
    void executeSearch(trimmed, selectedType, 1, false);
  }

  function handleSelectType(nextType: string) {
    setSelectedType(nextType);
    const trimmed = activeQuery.trim() || queryInput.trim();
    const qs = new URLSearchParams();
    if (trimmed) qs.set("q", trimmed);
    if (nextType) qs.set("types", nextType);
    router.replace(qs.toString() ? `/search?${qs.toString()}` : "/search", { scroll: false });
    if (trimmed) {
      setActiveQuery(trimmed);
      void executeSearch(trimmed, nextType, 1, false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8 border-b pb-8">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
          Unified Index
        </p>
        <h1 className="font-display mt-2 text-3xl text-[var(--fg-primary)] sm:text-4xl">
          Search the ARETE Archive
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--fg-secondary)]">
          Query lessons, subjects, reference articles, forum discussions, Q&amp;A threads, India current affairs, and fellow learners from a single ranked index.
        </p>

        {/* Search Input with Live Suggest */}
        <form onSubmit={submitSearch} className="relative mt-6">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
              <input
                type="search"
                value={queryInput}
                onFocus={() => setSuggestOpen(true)}
                onChange={(e) => {
                  setQueryInput(e.target.value);
                  setSuggestOpen(true);
                }}
                placeholder="Search any concept, Indian constitutional topic, skill, or discussion..."
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] py-3 pl-11 pr-10 text-sm text-[var(--fg-primary)] shadow-sm"
              />
              {queryInput && (
                <button
                  type="button"
                  aria-label="Clear query"
                  onClick={() => {
                    setQueryInput("");
                    setSuggestions([]);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--fg-muted)] hover:text-[var(--fg-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              {suggestOpen && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-30 mt-2 overflow-hidden rounded-xl border bg-[var(--bg-surface)] shadow-lg">
                  <div className="border-b px-3.5 py-2 font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                    Quick Jumps
                  </div>
                  <ul>
                    {suggestions.map((s) => {
                      const href =
                        s.entity_type === "subject"
                          ? `/library?subject=${encodeURIComponent(s.slug)}`
                          : `/topics/${s.slug}`;
                      return (
                        <li key={`${s.entity_type}-${s.slug}`}>
                          <Link
                            href={href}
                            onClick={() => setSuggestOpen(false)}
                            className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-[var(--bg-muted)]"
                          >
                            <span className="font-medium text-[var(--fg-primary)]">{s.title}</span>
                            <span className="rounded bg-[var(--accent-bronze-soft)] px-2 py-0.5 font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                              {s.entity_type}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-3 text-xs font-semibold text-[var(--accent-primary-fg)] transition hover:opacity-90"
            >
              Search Archive
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        {/* Entity Filter Chips */}
        <div className="mt-5 flex flex-wrap gap-2">
          {TYPE_OPTIONS.map((t) => (
            <button
              key={t.id || "all"}
              type="button"
              onClick={() => handleSelectType(t.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                selectedType === t.id
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                  : "bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-[var(--accent-crimson)]/40 bg-[var(--accent-crimson)]/10 px-4 py-3 text-xs font-medium text-[var(--accent-crimson)]">
          {error}
        </div>
      )}

      {!activeQuery.trim() ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Link href="/library" className="arete-card rounded-2xl p-6">
            <BookOpen className="h-5 w-5 text-[var(--accent-bronze)]" />
            <h2 className="font-display mt-3 text-xl text-[var(--fg-primary)]">Browse Library</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-secondary)]">
              Explore all 41 categories, 310+ subjects, and structured topic sequences.
            </p>
          </Link>
          <Link href="/india" className="arete-card rounded-2xl p-6">
            <Compass className="h-5 w-5 text-[var(--accent-bronze)]" />
            <h2 className="font-display mt-3 text-xl text-[var(--fg-primary)]">India &amp; Civics</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-secondary)]">
              Constitution, governance, taxation, law, and source-verified current affairs.
            </p>
          </Link>
          <Link href="/community" className="arete-card rounded-2xl p-6">
            <Sparkles className="h-5 w-5 text-[var(--accent-bronze)]" />
            <h2 className="font-display mt-3 text-xl text-[var(--fg-primary)]">Forum &amp; Q&amp;A</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-secondary)]">
              Read peer debates, book recommendations, and verified answers.
            </p>
          </Link>
        </div>
      ) : loading && results.length === 0 ? (
        <div className="rounded-2xl border bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--fg-muted)]">
          Searching across all indices...
        </div>
      ) : results.length === 0 ? (
        <div className="rounded-2xl border bg-[var(--bg-surface)] p-10 text-center">
          <p className="font-display text-xl text-[var(--fg-primary)]">
            No matches for &ldquo;{activeQuery}&rdquo;
          </p>
          <p className="mt-2 text-sm text-[var(--fg-secondary)]">
            Try a broader keyword or switch the content filter to All Results.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="font-mono text-xs text-[var(--fg-muted)]">
            Showing {results.length} ranked matches for &ldquo;{activeQuery}&rdquo;
          </p>
          {results.map((r) => (
            <Link
              key={`${r.entity_type}-${r.id}`}
              href={resolveResultHref(r)}
              className="arete-card block rounded-2xl p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded bg-[var(--accent-bronze-soft)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-bronze)]">
                  {TYPE_LABEL[r.entity_type] ?? r.entity_type}
                </span>
                <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                  Relevance {r.rank.toFixed(2)}
                </span>
              </div>
              <h2 className="font-display mt-2 text-xl text-[var(--fg-primary)]">
                {r.title}
              </h2>
              {r.snippet && (
                <p className="mt-1.5 line-clamp-2 text-sm text-[var(--fg-secondary)]">
                  {r.entity_type === "user" ? `@${r.snippet}` : r.snippet}
                </p>
              )}
            </Link>
          ))}

          {hasMore && (
            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loading}
                onClick={() => executeSearch(activeQuery, selectedType, page + 1, true)}
                className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-2.5 text-xs font-semibold text-[var(--fg-primary)]"
              >
                {loading ? "Loading..." : "Load More Results"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
