"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowBigDown,
  ArrowBigUp,
  Bookmark,
  ExternalLink,
  Flag,
  Lock,
  Megaphone,
  MessageSquare,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { apiFetch, ClientApiError } from "@/lib/api-client";
import { createBrowserDb } from "@/lib/supabase/browser";

export interface CommunitySummary {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  is_official: boolean;
  members: number;
  joined: boolean;
}

export interface PostItem {
  id: string;
  kind: "text" | "link";
  title: string;
  body: string | null;
  url: string | null;
  score: number;
  comment_count: number;
  is_locked: boolean;
  status: string;
  created_at: string;
  author_id: string;
  community: { slug: string; name: string } | null;
  author: { username: string; display_name: string | null; avatar_url: string | null } | null;
  myVote: -1 | 0 | 1;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  published_at: string | null;
}

interface CommunityFeedClientProps {
  initialCommunities: CommunitySummary[];
  initialPosts: PostItem[];
  initialHasMore: boolean;
  initialCommunitySlug: string;
  initialSort: "new" | "top";
  initialAnnouncements: AnnouncementItem[];
  viewerId: string | null;
  hasSupabaseEnv: boolean;
}

const REPORT_REASONS = [
  { value: "spam", label: "Spam or self-promotion" },
  { value: "misinformation", label: "Factual inaccuracy" },
  { value: "harassment", label: "Harassment or abuse" },
  { value: "off_topic", label: "Off-topic for this room" },
  { value: "other", label: "Other policy concern" },
] as const;

export function CommunityFeedClient({
  initialCommunities,
  initialPosts,
  initialHasMore,
  initialCommunitySlug,
  initialSort,
  initialAnnouncements,
  viewerId,
  hasSupabaseEnv,
}: CommunityFeedClientProps) {
  const router = useRouter();
  const [communities, setCommunities] = useState<CommunitySummary[]>(initialCommunities);
  const [posts, setPosts] = useState<PostItem[]>(initialPosts);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [selectedSlug, setSelectedSlug] = useState(initialCommunitySlug);
  const [sort, setSort] = useState<"new" | "top">(initialSort);
  const [page, setPage] = useState(1);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [joiningSlug, setJoiningSlug] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [postCommunity, setPostCommunity] = useState(
    initialCommunitySlug || initialCommunities[0]?.slug || ""
  );
  const [postKind, setPostKind] = useState<"text" | "link">("text");
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postUrl, setPostUrl] = useState("");
  const [submittingPost, setSubmittingPost] = useState(false);

  // Report inline state
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<string>("misinformation");
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  // Bookmarked posts tracking
  const [bookmarkedIds, setBookmarkedIds] = useState<Record<string, boolean>>({});

  const activeCommunity = useMemo(
    () => communities.find((c) => c.slug === selectedSlug) ?? null,
    [communities, selectedSlug]
  );

  const composerCommunity = useMemo(
    () => communities.find((c) => c.slug === postCommunity) ?? null,
    [communities, postCommunity]
  );

  // Load feed when filter/sort changes
  async function loadPosts(nextSlug: string, nextSort: "new" | "top", nextPage: number, append: boolean) {
    setLoadingFeed(true);
    setFeedback(null);
    try {
      const qs = new URLSearchParams();
      if (nextSlug) qs.set("community", nextSlug);
      qs.set("sort", nextSort);
      qs.set("page", String(nextPage));
      const res = await apiFetch<PostItem[]>(`/api/posts?${qs.toString()}`);
      setPosts((prev) => (append ? [...prev, ...res.data] : res.data));
      setHasMore(Boolean(res.meta?.hasMore));
      setPage(nextPage);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not load community posts.",
      });
    } finally {
      setLoadingFeed(false);
    }
  }

  function handleSelectCommunity(slug: string) {
    setSelectedSlug(slug);
    if (slug) setPostCommunity(slug);
    const qs = new URLSearchParams();
    if (slug) qs.set("community", slug);
    if (sort !== "new") qs.set("sort", sort);
    router.replace(qs.toString() ? `/community?${qs.toString()}` : "/community", { scroll: false });
    void loadPosts(slug, sort, 1, false);
  }

  function handleSelectSort(nextSort: "new" | "top") {
    setSort(nextSort);
    const qs = new URLSearchParams();
    if (selectedSlug) qs.set("community", selectedSlug);
    if (nextSort !== "new") qs.set("sort", nextSort);
    router.replace(qs.toString() ? `/community?${qs.toString()}` : "/community", { scroll: false });
    void loadPosts(selectedSlug, nextSort, 1, false);
  }

  // Subscribe to Realtime updates on posts
  useEffect(() => {
    if (!hasSupabaseEnv) return;
    let cancelled = false;
    try {
      const db = createBrowserDb();
      const channel = db
        .channel("arete-community-feed")
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "posts" },
          (payload) => {
            if (cancelled) return;
            const updated = payload.new as Partial<PostItem> & { id?: string };
            if (!updated.id) return;
            setPosts((prev) =>
              prev.map((p) =>
                p.id === updated.id
                  ? {
                      ...p,
                      score: typeof updated.score === "number" ? updated.score : p.score,
                      comment_count:
                        typeof updated.comment_count === "number"
                          ? updated.comment_count
                          : p.comment_count,
                      is_locked:
                        typeof updated.is_locked === "boolean" ? updated.is_locked : p.is_locked,
                      title: updated.title ?? p.title,
                    }
                  : p
              )
            );
          }
        )
        .on(
          "postgres_changes",
          { event: "DELETE", schema: "public", table: "posts" },
          (payload) => {
            if (cancelled) return;
            const removed = payload.old as { id?: string };
            if (!removed.id) return;
            setPosts((prev) => prev.filter((p) => p.id !== removed.id));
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
  }, [hasSupabaseEnv]);

  async function toggleMembership(slug: string, currentlyJoined: boolean) {
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent("/community")}`);
      return;
    }
    setJoiningSlug(slug);
    setFeedback(null);
    try {
      if (currentlyJoined) {
        await apiFetch(`/api/communities/${slug}/membership`, { method: "DELETE" });
      } else {
        await apiFetch(`/api/communities/${slug}/membership`, { method: "POST" });
      }
      setCommunities((prev) =>
        prev.map((c) =>
          c.slug === slug
            ? {
                ...c,
                joined: !currentlyJoined,
                members: Math.max(0, c.members + (currentlyJoined ? -1 : 1)),
              }
            : c
        )
      );
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not update community membership.",
      });
    } finally {
      setJoiningSlug(null);
    }
  }

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent("/community")}`);
      return;
    }
    setSubmittingPost(true);
    setFeedback(null);
    try {
      const payload =
        postKind === "link"
          ? {
              communitySlug: postCommunity,
              kind: "link" as const,
              title: postTitle.trim(),
              url: postUrl.trim(),
              body: postBody.trim() || undefined,
            }
          : {
              communitySlug: postCommunity,
              kind: "text" as const,
              title: postTitle.trim(),
              body: postBody.trim() || undefined,
            };

      const res = await apiFetch<{ id: string }>("/api/posts", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setPostTitle("");
      setPostBody("");
      setPostUrl("");
      setComposerOpen(false);
      setFeedback({ type: "ok", text: "Published to the forum." });
      router.push(`/community/post/${res.data.id}`);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Unable to publish post.",
      });
    } finally {
      setSubmittingPost(false);
    }
  }

  async function handleVote(postId: string, clicked: -1 | 1) {
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent("/community")}`);
      return;
    }
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const prevVote = target.myVote;
    const prevScore = target.score;
    const nextVote: -1 | 0 | 1 = prevVote === clicked ? 0 : clicked;
    const delta = nextVote - prevVote;

    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, myVote: nextVote, score: prevScore + delta } : p))
    );

    try {
      const res = await apiFetch<{ score: number; myVote: -1 | 0 | 1 }>("/api/votes", {
        method: "PUT",
        body: JSON.stringify({ target: "post", id: postId, value: nextVote }),
      });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, score: res.data.score, myVote: res.data.myVote } : p
        )
      );
    } catch {
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, myVote: prevVote, score: prevScore } : p))
      );
    }
  }

  async function toggleBookmark(postId: string) {
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent("/community")}`);
      return;
    }
    const currentlyBookmarked = Boolean(bookmarkedIds[postId]);
    setBookmarkedIds((prev) => ({ ...prev, [postId]: !currentlyBookmarked }));
    try {
      if (currentlyBookmarked) {
        await apiFetch(`/api/bookmarks/posts?postId=${encodeURIComponent(postId)}`, {
          method: "DELETE",
        });
      } else {
        await apiFetch("/api/bookmarks/posts", {
          method: "PUT",
          body: JSON.stringify({ postId }),
        });
      }
    } catch {
      setBookmarkedIds((prev) => ({ ...prev, [postId]: currentlyBookmarked }));
    }
  }

  async function handleDeletePost(postId: string) {
    try {
      await apiFetch(`/api/posts/${postId}`, { method: "DELETE" });
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setFeedback({ type: "ok", text: "Post removed." });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not remove post.",
      });
    }
  }

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reportingId) return;
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent("/community")}`);
      return;
    }
    setSubmittingReport(true);
    try {
      await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          target: "post",
          id: reportingId,
          reason: reportReason,
          details: reportDetails.trim() || undefined,
        }),
      });
      setReportingId(null);
      setReportDetails("");
      setFeedback({ type: "ok", text: "Report submitted for moderator review." });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not submit report.",
      });
    } finally {
      setSubmittingReport(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header Banner */}
      <div className="mb-8 flex flex-col gap-5 border-b pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
            Fellowship &amp; Discourse
          </p>
          <h1 className="font-display mt-2 text-3xl text-[var(--fg-primary)] sm:text-4xl">
            {activeCommunity ? `c/${activeCommunity.slug} — ${activeCommunity.name}` : "ARETE Community Forum"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--fg-secondary)]">
            {activeCommunity?.description ||
              "Structured, evidence-minded rooms for debate, field notes, study logs, and peer inquiry across every discipline."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/qa"
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium text-[var(--fg-primary)] transition hover:bg-[var(--bg-muted)]"
          >
            Open Q&amp;A Desk
          </Link>
          <button
            type="button"
            onClick={() => {
              if (!viewerId) {
                router.push(`/login?next=${encodeURIComponent("/community")}`);
                return;
              }
              setComposerOpen((o) => !o);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            {composerOpen ? "Close Draft" : "Start Discussion"}
          </button>
        </div>
      </div>

      {/* Announcements strip */}
      {initialAnnouncements.length > 0 && (
        <div className="mb-6 rounded-xl border border-[var(--accent-bronze)]/30 bg-[var(--accent-bronze-soft)] px-4 py-3">
          <div className="flex items-start gap-3">
            <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-bronze)]" />
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-[var(--fg-primary)]">
                {initialAnnouncements[0].title}
              </p>
              <p className="text-[var(--fg-secondary)]">{initialAnnouncements[0].body}</p>
            </div>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`mb-6 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "ok"
              ? "border-[var(--accent-viridian)]/40 bg-[var(--accent-viridian)]/10 text-[var(--accent-viridian)]"
              : "border-[var(--accent-crimson)]/40 bg-[var(--accent-crimson)]/10 text-[var(--accent-crimson)]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Composer */}
      {composerOpen && (
        <form
          onSubmit={handleCreatePost}
          className="arete-card mb-8 rounded-2xl p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl text-[var(--fg-primary)]">
              Draft New Post
            </h2>
            <div className="flex rounded-lg border bg-[var(--bg-elevated)] p-0.5 text-xs">
              {(["text", "link"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPostKind(k)}
                  className={`rounded-md px-3 py-1 font-medium capitalize transition ${
                    postKind === k
                      ? "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                      : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                  }`}
                >
                  {k === "text" ? "Essay / Discussion" : "Source Link"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                Community Room
              </label>
              <select
                value={postCommunity}
                onChange={(e) => setPostCommunity(e.target.value)}
                required
                className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--fg-primary)]"
              >
                {communities.map((c) => (
                  <option key={c.id} value={c.slug}>
                    c/{c.slug} — {c.name} {c.joined ? "(Joined)" : "(Join required)"}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              {composerCommunity && !composerCommunity.joined && (
                <button
                  type="button"
                  disabled={joiningSlug === composerCommunity.slug}
                  onClick={() => toggleMembership(composerCommunity.slug, false)}
                  className="w-full rounded-lg border border-[var(--accent-bronze)] bg-[var(--accent-bronze-soft)] px-4 py-2 text-xs font-semibold text-[var(--accent-bronze)] transition hover:opacity-90"
                >
                  {joiningSlug === composerCommunity.slug
                    ? "Joining..."
                    : `Join c/${composerCommunity.slug} first to post`}
                </button>
              )}
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
              Headline
            </label>
            <input
              type="text"
              required
              minLength={4}
              maxLength={200}
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="State a clear thesis, observation, or question..."
              className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--fg-primary)]"
            />
          </div>

          {postKind === "link" && (
            <div className="mt-4">
              <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                Reference URL (https://)
              </label>
              <input
                type="url"
                required
                value={postUrl}
                onChange={(e) => setPostUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--fg-primary)]"
              />
            </div>
          )}

          <div className="mt-4">
            <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
              Context / Notes {postKind === "link" ? "(Optional)" : ""}
            </label>
            <textarea
              rows={4}
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              placeholder="Explain what evidence supports your view, what assumptions matter, or what you tested..."
              className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--fg-primary)]"
            />
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="rounded-lg border px-4 py-2 text-xs font-medium text-[var(--fg-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingPost || !composerCommunity?.joined}
              className="rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50"
            >
              {submittingPost ? "Publishing..." : "Publish Post"}
            </button>
          </div>
        </form>
      )}

      {/* Main 2-column Layout */}
      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        {/* Left: Rooms Directory */}
        <aside className="space-y-4">
          <div className="rounded-2xl border bg-[var(--bg-surface)] p-4">
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--fg-muted)]">
              Reading Rooms ({communities.length})
            </p>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => handleSelectCommunity("")}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                  selectedSlug === ""
                    ? "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                    : "text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--fg-primary)]"
                }`}
              >
                <span>All Rooms</span>
                <span className="font-mono text-[10px] opacity-80">Feed</span>
              </button>

              {communities.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 transition ${
                    selectedSlug === c.slug
                      ? "bg-[var(--accent-bronze-soft)] text-[var(--fg-primary)] ring-1 ring-[var(--accent-bronze)]/40"
                      : "hover:bg-[var(--bg-muted)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectCommunity(c.slug)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-[var(--fg-primary)]">
                        c/{c.slug}
                      </span>
                      {c.is_official && (
                        <ShieldCheck
                          className="h-3.5 w-3.5 shrink-0 text-[var(--accent-bronze)]"
                          aria-label="Official ARETE room"
                        />
                      )}
                    </div>
                    <p className="mt-0.5 flex items-center gap-1 font-mono text-[10px] text-[var(--fg-muted)]">
                      <Users className="h-3 w-3" /> {c.members} members
                    </p>
                  </button>
                  <button
                    type="button"
                    disabled={joiningSlug === c.slug}
                    onClick={() => toggleMembership(c.slug, c.joined)}
                    className={`shrink-0 rounded-md px-2 py-1 font-mono text-[10px] font-medium transition ${
                      c.joined
                        ? "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:text-[var(--accent-crimson)]"
                        : "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:opacity-90"
                    }`}
                  >
                    {joiningSlug === c.slug ? "..." : c.joined ? "Joined" : "Join"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Right: Feed Stream */}
        <section className="space-y-4">
          {/* Sort bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-[var(--bg-surface)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              {(
                [
                  { id: "new", label: "Latest" },
                  { id: "top", label: "Top Rated" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectSort(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    sort === tab.id
                      ? "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                      : "text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {activeCommunity && (
              <button
                type="button"
                onClick={() => toggleMembership(activeCommunity.slug, activeCommunity.joined)}
                disabled={joiningSlug === activeCommunity.slug}
                className="rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
              >
                {activeCommunity.joined ? `Leave c/${activeCommunity.slug}` : `Join c/${activeCommunity.slug}`}
              </button>
            )}
          </div>

          {loadingFeed && posts.length === 0 ? (
            <div className="rounded-2xl border bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--fg-muted)]">
              Loading community threads...
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-2xl border bg-[var(--bg-surface)] p-10 text-center">
              <p className="font-display text-xl text-[var(--fg-primary)]">
                No threads published here yet
              </p>
              <p className="mt-2 text-sm text-[var(--fg-secondary)]">
                Join this room and open the first structured discussion.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => (
                <article key={post.id} className="arete-card rounded-2xl p-5">
                  <div className="flex gap-4">
                    {/* Vote Column */}
                    <div className="flex flex-col items-center gap-1 pt-0.5">
                      <button
                        type="button"
                        aria-label="Upvote post"
                        onClick={() => handleVote(post.id, 1)}
                        className={`rounded-md p-1 transition ${
                          post.myVote === 1
                            ? "bg-[var(--accent-bronze-soft)] text-[var(--accent-bronze)]"
                            : "text-[var(--fg-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--fg-primary)]"
                        }`}
                      >
                        <ArrowBigUp className="h-5 w-5" />
                      </button>
                      <span className="font-mono text-xs font-semibold text-[var(--fg-primary)]">
                        {post.score}
                      </span>
                      <button
                        type="button"
                        aria-label="Downvote post"
                        onClick={() => handleVote(post.id, -1)}
                        className={`rounded-md p-1 transition ${
                          post.myVote === -1
                            ? "bg-[var(--accent-crimson)]/15 text-[var(--accent-crimson)]"
                            : "text-[var(--fg-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--fg-primary)]"
                        }`}
                      >
                        <ArrowBigDown className="h-5 w-5" />
                      </button>
                    </div>

                    {/* Content Column */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--fg-muted)]">
                        {post.community && (
                          <button
                            type="button"
                            onClick={() => handleSelectCommunity(post.community!.slug)}
                            className="font-semibold text-[var(--accent-bronze)] hover:underline"
                          >
                            c/{post.community.slug}
                          </button>
                        )}
                        <span>•</span>
                        {post.author?.username ? (
                          <Link
                            href={`/profile/${post.author.username}`}
                            className="hover:text-[var(--fg-primary)] hover:underline"
                          >
                            @{post.author.username}
                          </Link>
                        ) : (
                          <span>Member</span>
                        )}
                        <span>•</span>
                        <time dateTime={post.created_at}>
                          {new Date(post.created_at).toLocaleDateString()}
                        </time>
                        {post.is_locked && (
                          <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-muted)] px-1.5 py-0.5 text-[10px]">
                            <Lock className="h-3 w-3" /> Locked
                          </span>
                        )}
                      </div>

                      <Link href={`/community/post/${post.id}`} className="mt-1.5 block group">
                        <h3 className="font-display text-xl text-[var(--fg-primary)] transition group-hover:text-[var(--accent-bronze)]">
                          {post.title}
                        </h3>
                      </Link>

                      {post.kind === "link" && post.url && (
                        <a
                          href={post.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-lg border bg-[var(--bg-elevated)] px-3 py-1.5 font-mono text-xs text-[var(--accent-primary)] hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{post.url}</span>
                        </a>
                      )}

                      {post.body && (
                        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--fg-secondary)]">
                          {post.body}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[var(--fg-muted)]">
                        <Link
                          href={`/community/post/${post.id}`}
                          className="inline-flex items-center gap-1.5 font-medium hover:text-[var(--fg-primary)]"
                        >
                          <MessageSquare className="h-4 w-4" />
                          {post.comment_count} {post.comment_count === 1 ? "reply" : "replies"}
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleBookmark(post.id)}
                          className={`inline-flex items-center gap-1.5 hover:text-[var(--fg-primary)] ${
                            bookmarkedIds[post.id] ? "text-[var(--accent-bronze)]" : ""
                          }`}
                        >
                          <Bookmark className="h-4 w-4" />
                          {bookmarkedIds[post.id] ? "Saved" : "Save"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setReportingId((cur) => (cur === post.id ? null : post.id))
                          }
                          className="inline-flex items-center gap-1.5 hover:text-[var(--accent-crimson)]"
                        >
                          <Flag className="h-3.5 w-3.5" />
                          Report
                        </button>
                        {viewerId && viewerId === post.author_id && (
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post.id)}
                            className="inline-flex items-center gap-1.5 hover:text-[var(--accent-crimson)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        )}
                      </div>

                      {reportingId === post.id && (
                        <form
                          onSubmit={handleReportSubmit}
                          className="mt-4 rounded-xl border bg-[var(--bg-elevated)] p-3.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={reportReason}
                              onChange={(e) => setReportReason(e.target.value)}
                              className="rounded-md border bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                            >
                              {REPORT_REASONS.map((r) => (
                                <option key={r.value} value={r.value}>
                                  {r.label}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={reportDetails}
                              onChange={(e) => setReportDetails(e.target.value)}
                              placeholder="Optional context for moderators..."
                              className="min-w-[180px] flex-1 rounded-md border bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                            />
                            <button
                              type="submit"
                              disabled={submittingReport}
                              className="rounded-md bg-[var(--accent-crimson)] px-3 py-1.5 font-medium text-white"
                            >
                              {submittingReport ? "Sending..." : "Submit"}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  </div>
                </article>
              ))}

              {hasMore && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    disabled={loadingFeed}
                    onClick={() => loadPosts(selectedSlug, sort, page + 1, true)}
                    className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-2.5 text-xs font-semibold text-[var(--fg-primary)] transition hover:bg-[var(--bg-muted)]"
                  >
                    {loadingFeed ? "Loading..." : "Load Older Threads"}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
