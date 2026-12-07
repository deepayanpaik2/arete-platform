import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, History, ShieldCheck } from "lucide-react";
import { getSafeServerDb } from "@/lib/server-data";

export const dynamic = "force-dynamic";

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = await getSafeServerDb();
  if (!db) notFound();

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
  const { data: article } = await db
    .from("articles")
    .select(
      `id, slug, title, summary, body, status, review_status, version, published_at, last_verified_on, updated_at,
       author:profiles!author_id(username, display_name),
       references:article_references(id, citation, url, position),
       revisions:article_revisions(id, version, change_note, created_at)`
    )
    .eq(isUuid ? "id" : "slug", slug)
    .maybeSingle();

  if (!article) notFound();

  const body = (article.body ?? {}) as {
    sections?: Array<{
      heading?: string;
      subheading?: string;
      content?: string;
      table?: { headers: string[]; rows: string[][] };
    }>;
    infobox?: Record<string, string>;
    related?: string[];
  };
  const sections = Array.isArray(body.sections) ? body.sections : [];
  const infobox = body.infobox && typeof body.infobox === "object" ? body.infobox : {};
  const refs = ((article.references ?? []) as Array<{ id: string; citation: string; url: string | null; position: number }>).sort(
    (a, b) => a.position - b.position
  );
  const revs = ((article.revisions ?? []) as Array<{ id: string; version: number; change_note: string | null; created_at: string }>).sort(
    (a, b) => b.version - a.version
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Link href="/articles" className="font-mono text-xs text-[var(--fg-muted)] hover:underline">
        ← Back to Verified Articles
      </Link>

      <header className="mt-4 border-b border-[var(--border-subtle)] pb-6">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-bronze-soft)] px-2.5 py-0.5 uppercase text-[var(--accent-bronze)]">
            <ShieldCheck className="h-3.5 w-3.5" />
            {article.review_status.replace(/_/g, " ")} • v{article.version}
          </span>
          {article.last_verified_on && (
            <span className="text-[var(--fg-muted)]">Last verified: {article.last_verified_on}</span>
          )}
          <span className="text-[var(--fg-muted)]">
            Updated: {new Date(article.updated_at).toLocaleDateString()}
          </span>
        </div>

        <h1 className="font-display mt-3 text-4xl text-[var(--fg-primary)] sm:text-5xl">
          {article.title}
        </h1>
        {article.summary && (
          <p className="mt-3 text-base leading-relaxed text-[var(--fg-secondary)]">{article.summary}</p>
        )}
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {sections.length === 0 ? (
            <div className="arete-card rounded-2xl p-6 text-sm text-[var(--fg-secondary)]">
              Article sections are stored in structured JSONB and can be authored in Admin Studio.
            </div>
          ) : (
            sections.map((sec, idx) => (
              <section key={idx} className="arete-card rounded-2xl p-6">
                {sec.heading && <h2 className="font-display text-2xl text-[var(--fg-primary)]">{sec.heading}</h2>}
                {sec.subheading && <h3 className="mt-2 text-sm font-semibold text-[var(--accent-bronze)]">{sec.subheading}</h3>}
                {sec.content && <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[var(--fg-secondary)]">{sec.content}</p>}
                {sec.table && (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[var(--bg-muted)] font-mono uppercase">
                        <tr>
                          {sec.table.headers.map((h) => (
                            <th key={h} className="px-3 py-2.5">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {sec.table.rows.map((r, ri) => (
                          <tr key={ri}>
                            {r.map((cell, ci) => (
                              <td key={ci} className="px-3 py-2.5 text-[var(--fg-secondary)]">{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ))
          )}

          {refs.length > 0 && (
            <section className="arete-card rounded-2xl p-6">
              <h2 className="font-display text-2xl text-[var(--fg-primary)]">References & Footnotes</h2>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs text-[var(--fg-secondary)]">
                {refs.map((r) => (
                  <li key={r.id}>
                    <span>{r.citation}</span>
                    {r.url && (
                      <a href={r.url} target="_blank" rel="noopener noreferrer" className="ml-1.5 inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline">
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
          {Object.keys(infobox).length > 0 && (
            <div className="arete-card rounded-2xl p-5">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-bronze)]">
                Reference Summary
              </p>
              <dl className="mt-3 divide-y divide-[var(--border-subtle)] text-xs">
                {Object.entries(infobox).map(([k, v]) => (
                  <div key={k} className="py-2">
                    <dt className="font-semibold text-[var(--fg-primary)]">{k}</dt>
                    <dd className="mt-0.5 text-[var(--fg-secondary)]">{String(v)}</dd>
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
            {revs.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--fg-secondary)]">Version {article.version} — initial revision.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs">
                {revs.map((r) => (
                  <li key={r.id} className="border-l-2 border-[var(--border-strong)] pl-2.5">
                    <p className="font-mono font-semibold">v{r.version}</p>
                    <p className="text-[var(--fg-secondary)]">{r.change_note || "Editorial update"}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
