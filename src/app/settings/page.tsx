'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { LogOut, Save, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { ProfileVisibility } from '@/types/database';

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [authMissing, setAuthMissing] = useState(false);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [visibility, setVisibility] = useState<ProfileVisibility>('public');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(20);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const res = await fetch('/api/profile');
      if (!res.ok) {
        setAuthMissing(true);
        setLoading(false);
        return;
      }
      const data = await res.json();
      setUsername(data.profile.username);
      setDisplayName(data.profile.display_name);
      setBio(data.profile.bio ?? '');
      setVisibility(data.profile.visibility);
      if (data.preferences?.daily_goal_minutes) {
        setDailyGoalMinutes(data.preferences.daily_goal_minutes);
      }
      setLoading(false);
    }
    load();
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username,
        display_name: displayName,
        bio,
        visibility,
        preferences: { daily_goal_minutes: Number(dailyGoalMinutes) },
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStatusMsg(json.error ?? 'Failed to save changes.');
      return;
    }
    setStatusMsg('Profile & privacy settings saved.');
  }

  async function signOut(globalScope: boolean) {
    await fetch('/api/auth/signout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ global: globalScope }),
    });
    router.push('/');
    router.refresh();
  }

  async function deleteAccount() {
    const confirmed = window.confirm(
      'Permanently delete your ARETE account and personal data? This cannot be undone.'
    );
    if (!confirmed) return;
    const res = await fetch('/api/auth/account', { method: 'DELETE' });
    if (res.ok) {
      router.push('/');
      router.refresh();
    } else {
      const err = await res.json().catch(() => ({}));
      setStatusMsg(err.error ?? 'Account deletion failed.');
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="h-72 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />
      </div>
    );
  }

  if (authMissing) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="arete-card rounded-2xl p-8">
          <h1 className="font-display text-3xl text-[var(--fg-primary)]">Account Settings</h1>
          <p className="mt-3 text-sm text-[var(--fg-secondary)]">
            Sign in with Google to configure your profile, privacy visibility, and session security.
          </p>
          <Link
            href="/auth?next=/settings"
            className="mt-6 inline-block rounded-xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--accent-primary-fg)]"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="border-b border-[var(--border-subtle)] pb-5">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
          Profile & Security
        </p>
        <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)]">Account Settings</h1>
      </div>

      <form onSubmit={saveProfile} className="arete-card mt-8 space-y-5 rounded-2xl p-6 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[var(--fg-primary)]">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--fg-primary)]">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--fg-primary)]">Biography</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[var(--fg-primary)]">
              Profile Visibility
            </label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as ProfileVisibility)}
              className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
            >
              <option value="public">Public (Anyone)</option>
              <option value="members">Members Only</option>
              <option value="private">Private (Only Me)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--fg-primary)]">
              Daily Learning Goal (Minutes)
            </label>
            <input
              type="number"
              min={5}
              max={480}
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
            />
          </div>
        </div>

        {statusMsg && (
          <p className="rounded-lg bg-[var(--accent-bronze-soft)] px-3 py-2 text-xs text-[var(--fg-primary)]">
            {statusMsg}
          </p>
        )}

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Settings</span>
        </button>
      </form>

      <div className="arete-card mt-6 space-y-4 rounded-2xl p-6">
        <h2 className="font-display text-2xl text-[var(--fg-primary)]">Session & Account Control</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => signOut(false)}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] px-4 py-2 text-xs font-medium hover:bg-[var(--bg-muted)]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out (This Device)</span>
          </button>
          <button
            type="button"
            onClick={() => signOut(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] px-4 py-2 text-xs font-medium hover:bg-[var(--bg-muted)]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out From All Devices</span>
          </button>
          <button
            type="button"
            onClick={deleteAccount}
            className="ml-auto inline-flex items-center gap-2 rounded-xl border border-[var(--accent-crimson)]/40 bg-[var(--accent-crimson)]/10 px-4 py-2 text-xs font-semibold text-[var(--accent-crimson)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Account</span>
          </button>
        </div>
      </div>
    </div>
  );
}
