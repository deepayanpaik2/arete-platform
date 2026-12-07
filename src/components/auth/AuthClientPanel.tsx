'use client';

import React, { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, LogIn, Shield } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { AreteEmblem } from '@/components/ui/AreteEmblem';

export function AuthClientPanel({
  isSupabaseConfigured,
}: {
  isSupabaseConfigured: boolean;
}) {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') ?? '/dashboard';
  const callbackError = searchParams.get('error');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(callbackError);

  async function handleGoogleSignIn() {
    setErrorMsg(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg('Supabase environment variables are not configured yet.');
      return;
    }

    setLoading(true);
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });

    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
    }
  }

  return (
    <div className="arete-card rounded-2xl p-8 sm:p-10">
      <div className="flex items-center gap-3">
        <AreteEmblem className="h-10 w-10 text-[var(--accent-primary)]" />
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
            Member Access
          </p>
          <h1 className="font-display text-3xl text-[var(--fg-primary)]">
            Enter ARETE Academy
          </h1>
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-[var(--fg-secondary)]">
        Sign in or create your scholar profile using Google Authentication. New accounts
        automatically provision a persistent profile, learning progress tracker, bookmarks, and
        community identity.
      </p>

      {errorMsg && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-[var(--accent-crimson)]/40 bg-[var(--accent-crimson)]/10 p-3.5 text-xs text-[var(--fg-primary)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[var(--accent-crimson)]" />
          <div>
            <p className="font-semibold">Authentication Error</p>
            <p className="mt-0.5 text-[var(--fg-secondary)]">{errorMsg}</p>
          </div>
        </div>
      )}

      {!isSupabaseConfigured ? (
        <div className="mt-6 rounded-xl border border-[var(--accent-bronze)]/40 bg-[var(--accent-bronze-soft)] p-5 text-xs leading-relaxed text-[var(--fg-primary)]">
          <p className="font-semibold text-sm">Supabase & Google OAuth Not Yet Connected</p>
          <p className="mt-2 text-[var(--fg-secondary)]">
            To activate live Google sign-in and database persistence:
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-[var(--fg-secondary)]">
            <li>Copy <code className="font-mono">.env.example</code> to <code className="font-mono">.env.local</code>.</li>
            <li>Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.</li>
            <li>Run the SQL migrations in <code className="font-mono">supabase/migrations/</code>.</li>
            <li>Enable the Google provider in Supabase Auth using your Google Cloud OAuth credentials.</li>
          </ol>
          <div className="mt-4">
            <Link
              href="/library"
              className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Continue browsing curriculum preview →
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="flex w-full items-center justify-center gap-3 rounded-xl bg-[var(--accent-primary)] px-5 py-3.5 text-sm font-semibold text-[var(--accent-primary-fg)] transition hover:opacity-92 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>{loading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
          </button>

          <div className="grid gap-2 pt-3 text-xs text-[var(--fg-muted)] sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-viridian)]" />
              <span>Persistent learning streaks & quizzes</span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="h-3.5 w-3.5 text-[var(--accent-bronze)]" />
              <span>Row-Level Security & profile privacy</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
