"use client";

import React, { useEffect, useState } from "react";
import { Calendar, ExternalLink, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface CurrentAffairsItem {
  id: string;
  title: string;
  summary: string;
  jurisdiction: string;
  published_on: string;
  last_verified_on: string | null;
  temporal_status: "current" | "historical";
  sources: Array<{ title: string; url: string }>;
}

export default function CurrentAffairsPage() {
  const [items, setItems] = useState<CurrentAffairsItem[]>([]);
  const [temporal, setTemporal] = useState<"" | "current" | "historical">("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (temporal) params.set("temporal", temporal);
    if (jurisdiction.trim()) params.set("jurisdiction", jurisdiction.trim());

    apiFetch<CurrentAffairsItem[]>(`/api/current-affairs?${params.toString()}`)
      .then((res) => {
        if (active) setItems(res.data ?? []);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [temporal, jurisdiction]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="border-b border-[var(--border-subtle)] pb-6">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
          Date-Aware & Source-Verified
        </p>
        <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)] sm:text-5xl">
          Current Affairs Desk
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-[var(--fg-secondary)]">
          Time-sensitive briefs require a verified date and primary sources before publication,
          clearly distinguishing active policy from historical context.
        </p>
      </header>

      <div className="mt-6 flex flex-wrap gap-3">
        <select
          value={temporal}
          onChange={(e) => setTemporal(e.target.value as typeof temporal)}
          aria-label="Filter temporal status"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
        >
          <option value="">All Temporal Statuses</option>
          <option value="current">Current</option>
          <option value="historical">Historical</option>
        </select>

        <input
          type="text"
          value={jurisdiction}
          onChange={(e) => setJurisdiction(e.target.value)}
          placeholder="Jurisdiction (e.g., India, West Bengal)..."
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
        />
      </div>

      <div className="mt-8">
        {loading ? (
          <div className="h-48 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />
        ) : items.length === 0 ? (
          <div className="arete-card rounded-2xl p-8 text-center text-sm text-[var(--fg-secondary)]">
            No published current-affairs briefs match this filter yet. Authorised editors can publish
            source-verified items via <code className="font-mono">/admin</code>.
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <article key={item.id} className="arete-card rounded-2xl p-6">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-bronze-soft)] px-2 py-0.5 uppercase text-[var(--accent-bronze)]">
                    <ShieldCheck className="h-3 w-3" />
                    {item.temporal_status}
                  </span>
                  <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5 text-[var(--fg-secondary)]">
                    {item.jurisdiction}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--fg-muted)]">
                    <Calendar className="h-3 w-3" />
                    Published: {item.published_on}
                    {item.last_verified_on && ` • Verified: ${item.last_verified_on}`}
                  </span>
                </div>

                <h2 className="font-display mt-3 text-2xl text-[var(--fg-primary)]">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--fg-secondary)]">{item.summary}</p>

                {item.sources?.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs">
                    {item.sources.map((s, i) => (
                      <a
                        key={i}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
                      >
                        <span>{s.title}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
