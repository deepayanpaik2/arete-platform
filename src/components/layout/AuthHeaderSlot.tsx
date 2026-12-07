"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Bookmark, LogIn, Settings, Shield, User as UserIcon } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface ProfileResponse {
  profile: { id: string; username: string; display_name: string | null; avatar_url: string | null };
  roles: string[];
}

interface NotificationItem {
  id: string;
  type: string;
  entity_type: string | null;
  entity_id: string | null;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

export function AuthHeaderSlot() {
  const [userData, setUserData] = useState<ProfileResponse | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [openNotif, setOpenNotif] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await apiFetch<ProfileResponse>("/api/profile");
        if (!active) return;
        setUserData(res.data);

        const notifRes = await apiFetch<NotificationItem[]>("/api/notifications?pageSize=10");
        if (!active) return;
        setNotifications(notifRes.data ?? []);
        setUnreadCount(notifRes.meta?.unreadCount ?? 0);
      } catch {
        if (active) setUserData(null);
      } finally {
        if (active) setLoaded(true);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  async function markAllRead() {
    try {
      await apiFetch("/api/notifications", {
        method: "PATCH",
        body: JSON.stringify({ all: true }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
      setUnreadCount(0);
    } catch {
      // Ignore transient error
    }
  }

  if (!loaded) {
    return <div className="h-9 w-24 rounded-lg bg-[var(--bg-muted)] animate-pulse" aria-hidden="true" />;
  }

  if (!userData) {
    return (
      <Link
        href="/login"
        className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold tracking-wide text-[var(--accent-primary-fg)] transition hover:opacity-90"
      >
        <LogIn className="h-3.5 w-3.5" />
        <span>Sign in</span>
      </Link>
    );
  }

  const isPrivileged = userData.roles.includes("admin") || userData.roles.includes("editor");

  return (
    <div className="relative flex items-center gap-1.5 sm:gap-2">
      {isPrivileged && (
        <Link
          href="/admin"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
        >
          <Shield className="h-3.5 w-3.5 text-[var(--accent-bronze)]" />
          <span>Admin</span>
        </Link>
      )}

      <Link
        href="/bookmarks"
        className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
        aria-label="Saved bookmarks"
        title="Bookmarks"
      >
        <Bookmark className="h-4 w-4" />
      </Link>

      <button
        type="button"
        onClick={() => setOpenNotif((v) => !v)}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-crimson)] px-1 font-mono text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {openNotif && (
        <div className="absolute right-0 top-11 z-50 w-80 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
              Notifications
            </span>
            <div className="flex items-center gap-3 text-xs">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="font-medium text-[var(--accent-bronze)] hover:underline"
                >
                  Mark all read
                </button>
              )}
              <Link
                href="/notifications"
                onClick={() => setOpenNotif(false)}
                className="text-[var(--fg-secondary)] hover:underline"
              >
                View all
              </Link>
            </div>
          </div>

          {notifications.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--fg-muted)]">No notifications yet.</p>
          ) : (
            <ul className="max-h-72 space-y-1.5 overflow-y-auto">
              {notifications.map((n) => (
                <li
                  key={n.id}
                  className={`rounded-lg p-2.5 text-xs ${
                    n.read_at ? "opacity-75" : "bg-[var(--accent-bronze-soft)]"
                  }`}
                >
                  <p className="font-semibold capitalize text-[var(--fg-primary)]">
                    {n.type.replace(/_/g, " ")}
                  </p>
                  <p className="mt-0.5 text-[var(--fg-secondary)]">
                    {String(n.data?.title ?? n.data?.message ?? n.entity_type ?? "Activity update")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Link
        href={`/profile/${userData.profile.username}`}
        className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)]"
      >
        <UserIcon className="h-3.5 w-3.5 text-[var(--accent-bronze)]" />
        <span className="hidden md:inline max-w-[110px] truncate">
          {userData.profile.display_name || userData.profile.username}
        </span>
      </Link>

      <Link
        href="/settings"
        className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
        aria-label="Account settings"
        title="Settings"
      >
        <Settings className="h-4 w-4" />
      </Link>
    </div>
  );
}
