'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, LogIn, Shield, User as UserIcon } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { NotificationRecord, ProfileRecord } from '@/types/database';

export function AuthHeaderSlot() {
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [openNotif, setOpenNotif] = useState(false);
  const [loaded, setLoaded] = useState(() => !getSupabaseBrowserClient());

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return;
    }

    let channel: ReturnType<typeof supabase.channel> | null = null;
    let active = true;

    async function loadSession() {
      if (!supabase) return;
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user) {
        setProfile(null);
        setLoaded(true);
        return;
      }

      const [{ data: prof }, { data: notifs }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        supabase
          .from('notifications')
          .select('*')
          .eq('recipient_id', user.id)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

      if (!active) return;

      setProfile((prof as ProfileRecord) ?? null);
      const list = (notifs ?? []) as NotificationRecord[];
      setNotifications(list);
      setUnreadCount(list.filter((n) => !n.is_read).length);
      setLoaded(true);

      // Realtime subscription scoped to this user's notifications
      channel = supabase
        .channel(`notifications:${user.id}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `recipient_id=eq.${user.id}`,
          },
          (payload: { new: NotificationRecord }) => {
            const incoming = payload.new;
            setNotifications((prev) => {
              if (prev.some((p) => p.id === incoming.id)) return prev;
              return [incoming, ...prev].slice(0, 15);
            });
            if (!incoming.is_read) {
              setUnreadCount((c) => c + 1);
            }
          }
        )
        .subscribe();
    }

    loadSession();

    const { data: authSub } = supabase.auth.onAuthStateChange(() => {
      loadSession();
    });

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, []);

  async function markAllRead() {
    const res = await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mark_all: true }),
    });
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    }
  }

  if (!loaded) {
    return (
      <div className="h-9 w-24 rounded-lg bg-[var(--bg-muted)] animate-pulse" aria-hidden="true" />
    );
  }

  if (!profile) {
    return (
      <Link
        href="/auth"
        className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold tracking-wide text-[var(--accent-primary-fg)] transition hover:opacity-90"
      >
        <LogIn className="h-3.5 w-3.5" />
        <span>Sign in</span>
      </Link>
    );
  }

  return (
    <div className="relative flex items-center gap-2">
      {(profile.primary_role === 'admin' ||
        profile.primary_role === 'editor' ||
        profile.primary_role === 'moderator') && (
        <Link
          href="/admin"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
          title="Administration & Content Studio"
        >
          <Shield className="h-3.5 w-3.5 text-[var(--accent-bronze)]" />
          <span>Admin</span>
        </Link>
      )}

      <button
        type="button"
        onClick={() => setOpenNotif((v) => !v)}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-crimson)] px-1 font-mono text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {openNotif && (
        <div className="absolute right-0 top-11 z-50 w-80 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
              Notifications
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-xs font-medium text-[var(--accent-bronze)] hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--fg-muted)]">
              No notifications yet.
            </p>
          ) : (
            <ul className="max-h-72 space-y-1.5 overflow-y-auto">
              {notifications.map((n) => (
                <li
                  key={n.id}
                  className={`rounded-lg p-2 text-xs ${
                    n.is_read ? 'opacity-75' : 'bg-[var(--accent-bronze-soft)]'
                  }`}
                >
                  <Link
                    href={n.link_url || '/dashboard'}
                    onClick={() => setOpenNotif(false)}
                    className="block"
                  >
                    <p className="font-semibold text-[var(--fg-primary)]">{n.title}</p>
                    {n.body && (
                      <p className="mt-0.5 line-clamp-2 text-[var(--fg-secondary)]">{n.body}</p>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Link
        href={`/profile/${profile.username}`}
        className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)]"
      >
        <UserIcon className="h-3.5 w-3.5 text-[var(--accent-bronze)]" />
        <span className="hidden md:inline max-w-[110px] truncate">{profile.display_name}</span>
      </Link>
    </div>
  );
}
