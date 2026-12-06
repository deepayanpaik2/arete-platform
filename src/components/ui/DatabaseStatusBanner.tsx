import React from 'react';
import Link from 'next/link';
import { Database } from 'lucide-react';

export function DatabaseStatusBanner({
  isLiveDatabase,
}: {
  isLiveDatabase: boolean;
}) {
  if (isLiveDatabase) return null;

  return (
    <div className="border-b border-[var(--accent-bronze)]/30 bg-[var(--accent-bronze-soft)] px-4 py-2.5 text-xs text-[var(--fg-primary)]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Database className="h-3.5 w-3.5 text-[var(--accent-bronze)] shrink-0" />
          <span>
            <strong>Curriculum Preview Mode:</strong> Add your Supabase credentials in{' '}
            <code className="font-mono text-[11px]">.env.local</code> and run migrations + seed to
            activate Google OAuth, persistent progress, community posts, and real-time sync.
          </span>
        </div>
        <Link
          href="/auth"
          className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-bronze)] hover:underline"
        >
          Setup Status →
        </Link>
      </div>
    </div>
  );
}
