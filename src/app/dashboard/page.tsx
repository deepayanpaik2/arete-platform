import React, { Suspense } from 'react';
import { getSessionContext } from '@/lib/auth';
import { getFeaturedHomepageData } from '@/lib/queries/knowledge';
import { isSupabaseConfigured } from '@/lib/env';
import { DashboardClient } from '@/components/dashboard/DashboardClient';

export const metadata = {
  title: 'Learning Dashboard',
};

async function DashboardContent() {
  const [session, featured] = await Promise.all([
    getSessionContext(),
    getFeaturedHomepageData(),
  ]);

  return (
    <DashboardClient
      profile={session?.profile ?? null}
      learningPaths={featured.learningPaths}
      isLiveDatabase={isSupabaseConfigured()}
    />
  );
}

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8 border-b border-[var(--border-subtle)] pb-5">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
          Personal Mastery Tracker
        </p>
        <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)]">
          Learning Dashboard
        </h1>
      </div>

      <Suspense fallback={<div className="h-96 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}
