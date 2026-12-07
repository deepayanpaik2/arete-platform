import React from "react";
import Link from "next/link";
import { AreteEmblem } from "@/components/ui/AreteEmblem";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] pb-24 lg:pb-12">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3">
              <AreteEmblem className="h-8 w-8 text-[var(--accent-primary)]" />
              <div>
                <p className="font-display text-2xl text-[var(--fg-primary)]">ARETE</p>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[var(--accent-bronze)]">
                  Become More Than You Are
                </p>
              </div>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--fg-secondary)]">
              A digital academy, structured knowledge library, and intellectual community built to
              help men aged 18+ cultivate rational judgment, practical capability, physical
              performance, and moral character.
            </p>
          </div>

          <div>
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
              Curriculum
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--fg-secondary)]">
              <li><Link href="/library" className="hover:text-[var(--fg-primary)]">Knowledge Library</Link></li>
              <li><Link href="/india" className="hover:text-[var(--fg-primary)]">India Programme</Link></li>
              <li><Link href="/current-affairs" className="hover:text-[var(--fg-primary)]">Current Affairs</Link></li>
              <li><Link href="/sports" className="hover:text-[var(--fg-primary)]">Sports Knowledge</Link></li>
              <li><Link href="/articles" className="hover:text-[var(--fg-primary)]">Verified Articles</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
              Academy
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[var(--fg-secondary)]">
              <li><Link href="/community" className="hover:text-[var(--fg-primary)]">Community Forum</Link></li>
              <li><Link href="/qa" className="hover:text-[var(--fg-primary)]">Questions & Answers</Link></li>
              <li><Link href="/search" className="hover:text-[var(--fg-primary)]">Global Search</Link></li>
              <li><Link href="/dashboard" className="hover:text-[var(--fg-primary)]">Personal Dashboard</Link></li>
              <li><Link href="/login" className="hover:text-[var(--fg-primary)]">Sign In / Register</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--fg-muted)] sm:flex-row sm:items-center">
          <p>ARETE — Become more knowledgeable. Become more capable. Become a better man.</p>
          <p className="font-mono">
            Evidence-based education • Health & financial modules are educational, not clinical or investment advice.
          </p>
        </div>
      </div>
    </footer>
  );
}
