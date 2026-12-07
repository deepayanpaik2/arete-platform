"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import { apiFetch, ClientApiError } from "@/lib/api-client";
import { createBrowserDb } from "@/lib/supabase/browser";

export interface NotificationRow {
  id: string;
  type: string;
  entity_type: string | null;
  entity_id: string | null;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

function notificationLink(n: NotificationRow): string | null {
  if (!n.entity_id) return null;
  switch (n.entity_type) {
    case "post":
      return `/community/post/${n.entity_id}`;
    case "question":
    case "answer":
      return n.data?.question_id
        ? `/qa/${String(n.data.question_id)}`
        : `/qa/${n.entity_id}`;
    case "lesson":
      return `/learn/${n.entity_id}`;
    case "article":
      return `/articles/${n.entity_id}`;
    default:
      return null;
  }
}

export function NotificationsClient({
  initialItems,
  initialUnreadCount,
  initialHasMore,
  viewerId,
  hasSupabaseEnv,
}: {
  initialItems: NotificationRow[];
  initialUnreadCount: number;
  initialHasMore: boolean;
  viewerId: string;
  hasSupabaseEnv: boolean;
}) {
  const [items, setItems] = useState<NotificationRow[]>(initialItems);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasSupabaseEnv) return;
    let cancelled = false;
    try {
      const db = createBrowserDb();
      const channel = db
        .channel(`arete-notifications-${viewerId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${viewerId}` },
          (payload) => {
            if (cancelled) return;
            const row = payload.new as NotificationRow;
            if (!row?.id) return;
            setItems((prev) => [row, ...prev]);
            setUnreadCount((c) => c + 1);
          }
        )
        .subscribe();

      return () => {
        cancelled = true;
        void db.removeChannel(channel);
      };
    } catch {
      return undefined;
    }
  }, [hasSupabaseEnv, viewerId]);

  async function markRead(ids?: string[]) {
    setError(null);
    try {
      await apiFetch("/api/notifications", {
        method: "PATCH",
        body: JSON.stringify(ids ? { ids } : { all: true }),
      });
      const now = new Date().toISOString();
      if (ids) {
        setItems((prev) =>
          prev.map((n) => (ids.includes(n.id) ? { ...n, read_at: n.read_at ?? now } : n))
        );
        setUnreadCount((c) => Math.max(0, c - ids.length));
      } else {
        setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? now })));
        setUnreadCount(0);
      }
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not update notifications.");
    }
  }

  async function loadMore() {
    setLoading(true);
    try {
      const nextPage = page + 1;
      const res = await apiFetch<NotificationRow[]>(`/api/notifications?page=${nextPage}`);
      setItems((prev) => [...prev, ...res.data]);
      setHasMore(Boolean(res.meta?.hasMore));
      setPage(nextPage);
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not load older alerts.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b pb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
            Activity &amp; Signals
          </p>
          <h1 className="font-display mt-2 text-3xl text-[var(--fg-primary)] sm:text-4xl">
            Notifications ({unreadCount} unread)
          </h1>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markRead()}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
          >
            <CheckCheck className="h-4 w-4 text-[var(--accent-viridian)]" />
            Mark All Read
          </button>
        )}
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-[var(--accent-crimson)]/40 bg-[var(--accent-crimson)]/10 px-4 py-3 text-xs font-medium text-[var(--accent-crimson)]">
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl border bg-[var(--bg-surface)] p-12 text-center">
          <Bell className="mx-auto h-8 w-8 text-[var(--fg-muted)]" />
          <p className="font-display mt-3 text-xl text-[var(--fg-primary)]">No notifications yet</p>
          <p className="mt-1.5 text-sm text-[var(--fg-secondary)]">
            Replies to your threads, accepted answers, and editorial alerts will appear here in real time.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => {
            const href = notificationLink(n);
            const unread = !n.read_at;
            return (
              <div
                key={n.id}
                className={`rounded-2xl border p-4 transition ${
                  unread
                    ? "border-[var(--accent-bronze)]/50 bg-[var(--accent-bronze-soft)]"
                    : "bg-[var(--bg-surface)]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                      <span>{n.type.replace(/_/g, " ")}</span>
                      <span>•</span>
                      <time dateTime={n.created_at}>
                        {new Date(n.created_at).toLocaleString()}
                      </time>
                    </div>
                    <p className="mt-1 text-sm font-medium text-[var(--fg-primary)]">
                      {String(n.data?.title ?? n.data?.message ?? n.entity_type ?? "Activity update")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {href && (
                      <Link
                        href={href}
                        onClick={() => {
                          if (unread) void markRead([n.id]);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
                      >
                        Open <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                    {unread && (
                      <button
                        type="button"
                        onClick={() => markRead([n.id])}
                        className="rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {hasMore && (
            <div className="pt-4 text-center">
              <button
                type="button"
                disabled={loading}
                onClick={loadMore}
                className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-2.5 text-xs font-semibold text-[var(--fg-primary)]"
              >
                {loading ? "Loading..." : "Load Older Notifications"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
