import React, { Suspense } from 'react';
import { isSupabaseConfigured } from '@/lib/env';
import { CommunityClient } from '@/components/community/CommunityClient';
import { DatabaseStatusBanner } from '@/components/ui/DatabaseStatusBanner';

export const metadata = {
  title: 'Community Forum',
};

export default function CommunityPage() {
  const isLive = isSupabaseConfigured();

  return (
    <div>
      <DatabaseStatusBanner isLiveDatabase={isLive} />
      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        <div className="border-b border-[var(--border-subtle)] pb-5">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
            Real-Time Intellectual Discourse
          </p>
          <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)]">
            ARETE Community
          </h1>
        </div>
      </div>
      <Suspense fallback={<div className="mx-auto max-w-7xl p-6 h-96 animate-pulse" />}>
        <CommunityClient isLiveDatabase={isLive} />
      </Suspense>
    </div>
  );
}
