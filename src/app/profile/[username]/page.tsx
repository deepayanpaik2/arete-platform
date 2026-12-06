import React, { Suspense } from 'react';
import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getSessionContext } from '@/lib/auth';
import { Award, Flame, Settings, Shield } from 'lucide-react';

async function ProfileLoader({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const supabase = await createSupabaseServerClient();
  const session = await getSessionContext();

  if (!supabase) {
    return (
      <div className="arete-card rounded-2xl p-8 text-center">
        <h1 className="font-display text-3xl text-[var(--fg-primary)]">Profile Unavailable</h1>
        <p className="mt-2 text-sm text-[var(--fg-secondary)]">
          Configure Supabase to view live scholar profiles.
        </p>
      </div>
    );
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username)
    .maybeSingle();

  if (!profile) {
    return (
      <div className="arete-card rounded-2xl p-8 text-center">
        <h1 className="font-display text-3xl text-[var(--fg-primary)]">Scholar Not Found</h1>
        <p className="mt-2 text-sm text-[var(--fg-secondary)]">
          This profile either does not exist or is set to private visibility.
        </p>
      </div>
    );
  }

  const isOwner = session?.userId === profile.id;

  const [{ data: posts }, { data: answers }, { data: memberships }] = await Promise.all([
    supabase
      .from('posts')
      .select('id, title, score, created_at, communities(name)')
      .eq('author_id', profile.id)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('answers')
      .select('id, body, score, is_accepted, question_id')
      .eq('author_id', profile.id)
      .eq('status', 'active')
      .limit(10),
    supabase
      .from('community_members')
      .select('communities(slug, name)')
      .eq('user_id', profile.id),
  ]);

  return (
    <div className="space-y-8">
      <div className="arete-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-[var(--accent-bronze-soft)] px-2 py-0.5 font-mono text-[11px] uppercase text-[var(--accent-bronze)]">
                {profile.primary_role}
              </span>
              <span className="font-mono text-xs text-[var(--fg-muted)]">@{profile.username}</span>
            </div>
            <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)]">
              {profile.display_name}
            </h1>
            {profile.bio && (
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--fg-secondary)]">
                {profile.bio}
              </p>
            )}
          </div>

          {isOwner && (
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] px-3.5 py-2 text-xs font-medium hover:bg-[var(--bg-muted)]"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Edit Profile & Privacy</span>
            </Link>
          )}
        </div>

        <div className="mt-6 flex flex-wrap gap-6 border-t border-[var(--border-subtle)] pt-5 text-xs">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-[var(--accent-bronze)]" />
            <span>
              <strong>{profile.current_streak}</strong> day streak
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>
              <strong>{profile.xp_points}</strong> XP
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[var(--accent-viridian)]" />
            <span>Visibility: {profile.visibility}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="arete-card rounded-2xl p-6">
          <h2 className="font-display text-2xl text-[var(--fg-primary)]">Published Posts</h2>
          {(posts ?? []).length === 0 ? (
            <p className="mt-3 text-xs text-[var(--fg-muted)]">No published posts yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {(posts ?? []).map((p: { id: string; title: string; score: number }) => (
                <li key={p.id} className="text-xs">
                  <Link href={`/community/post/${p.id}`} className="font-medium hover:underline">
                    {p.title}
                  </Link>
                  <span className="ml-2 font-mono text-[10px] text-[var(--fg-muted)]">
                    ({p.score} pts)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="arete-card rounded-2xl p-6">
          <h2 className="font-display text-2xl text-[var(--fg-primary)]">
            Submitted Answers & Communities
          </h2>
          <p className="mt-2 font-mono text-xs text-[var(--fg-muted)]">
            {answers?.length ?? 0} answers • {memberships?.length ?? 0} communities joined
          </p>
        </section>
      </div>
    </div>
  );
}

export default function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Suspense fallback={<div className="h-72 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />}>
        <ProfileLoader params={params} />
      </Suspense>
    </div>
  );
}
