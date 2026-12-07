import React from "react";
import Link from "next/link";
import { BookOpenCheck, Calendar, ShieldCheck } from "lucide-react";
import { getSafeServerDb } from "@/lib/server-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Verified Knowledge Articles",
};

export default async function ArticlesPage() {
  const db = await getSafeServerDb();
  const res = db
    ? await db
        .from("articles")
        .select("id, slug, title, summary, review_status, last_verified_on, published_at, version")
        .eq("status", "published")
        .order("published_at", { ascending: false })
    : { data: [] };

  const articles = res.data ?? [];

  return (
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
          Authoritative encyclopedic articles editable only by authorised editors—with structured
          headings, tables, footnotes, revision history, and verification timestamps.
        </p>
      </header>

      <div className="mt-8 space-y-4">
        {articles.length === 0 ? (
          <div className="arete-card rounded-2xl p-8 text-center">
            <p className="font-display text-2xl text-[var(--fg-primary)]">
              No Published Articles Yet
            </p>
            <p className="mt-2 text-xs text-[var(--fg-secondary)]">
              Authorised editors can create and publish encyclopedic articles via{" "}
              <Link href="/admin" className="text-[var(--accent-primary)] underline">
                Admin Studio
              </Link>
              .
            </p>
          </div>
        ) : (
          articles.map((art) => (
            <Link key={art.id} href={`/articles/${art.slug}`} className="arete-card block rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-bronze-soft)] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                  <ShieldCheck className="h-3 w-3" />
                  {art.review_status.replace(/_/g, " ")} • v{art.version}
                </span>
                {art.last_verified_on && (
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-[var(--fg-muted)]">
                    <Calendar className="h-3.5 w-3.5" />
                    Verified {art.last_verified_on}
                  </span>
                )}
              </div>
              <h2 className="font-display mt-3 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                {art.title}
              </h2>
              {art.summary && <p className="mt-2 text-sm text-[var(--fg-secondary)]">{art.summary}</p>}
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
