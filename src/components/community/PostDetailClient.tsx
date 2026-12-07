"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowBigDown,
  ArrowBigUp,
  ArrowLeft,
  Bookmark,
  CornerDownRight,
  ExternalLink,
  Flag,
  Lock,
  MessageSquare,
  Pencil,
  Trash2,
} from "lucide-react";
import { apiFetch, ClientApiError } from "@/lib/api-client";
import { createBrowserDb } from "@/lib/supabase/browser";
import type { PostItem } from "@/components/community/CommunityFeedClient";

export interface CommentItem {
  id: string;
  parent_id: string | null;
  depth: number;
  body: string;
  score: number;
  status: string;
  created_at: string;
  author_id: string;
  author: { username: string; display_name: string | null; avatar_url: string | null } | null;
  myVote: -1 | 0 | 1;
}

interface CommentNode extends CommentItem {
  children: CommentNode[];
}

interface PostDetailClientProps {
  initialPost: PostItem & { bookmarked: boolean };
  initialComments: CommentItem[];
  viewerId: string | null;
  hasSupabaseEnv: boolean;
}

function buildCommentTree(flat: CommentItem[]): CommentNode[] {
  const byId = new Map<string, CommentNode>();
  const roots: CommentNode[] = [];
  for (const c of flat) {
    byId.set(c.id, { ...c, children: [] });
  }
  for (const node of byId.values()) {
    if (node.parent_id && byId.has(node.parent_id)) {
      byId.get(node.parent_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export function PostDetailClient({
  initialPost,
  initialComments,
  viewerId,
  hasSupabaseEnv,
}: PostDetailClientProps) {
  const router = useRouter();
  const [post, setPost] = useState(initialPost);
  const [comments, setComments] = useState<CommentItem[]>(initialComments);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Edit post state
  const [editingPost, setEditingPost] = useState(false);
  const [editTitle, setEditTitle] = useState(initialPost.title);
  const [editBody, setEditBody] = useState(initialPost.body ?? "");

  // New root comment
  const [newComment, setNewComment] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);

  // Reply & edit comment states
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editCommentBody, setEditCommentBody] = useState("");

  // Report state
  const [reportingTarget, setReportingTarget] = useState<{
    target: "post" | "comment";
    id: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState("misinformation");
  const [reportDetails, setReportDetails] = useState("");

  const tree = useMemo(() => buildCommentTree(comments), [comments]);

  useEffect(() => {
    if (!hasSupabaseEnv) return;
    let cancelled = false;
    try {
      const db = createBrowserDb();
      const channel = db
        .channel(`arete-post-${post.id}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "comments", filter: `post_id=eq.${post.id}` },
          async () => {
            if (cancelled) return;
            try {
              const res = await apiFetch<CommentItem[]>(`/api/posts/${post.id}/comments`);
              if (!cancelled) setComments(res.data);
            } catch {
              // ignore transient fetch errors
            }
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
  }, [hasSupabaseEnv, post.id]);

  async function handlePostVote(clicked: -1 | 1) {
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent(`/community/post/${post.id}`)}`);
      return;
    }
    const prevVote = post.myVote;
    const prevScore = post.score;
    const nextVote: -1 | 0 | 1 = prevVote === clicked ? 0 : clicked;
    setPost((p) => ({ ...p, myVote: nextVote, score: prevScore + (nextVote - prevVote) }));
    try {
      const res = await apiFetch<{ score: number; myVote: -1 | 0 | 1 }>("/api/votes", {
        method: "PUT",
        body: JSON.stringify({ target: "post", id: post.id, value: nextVote }),
      });
      setPost((p) => ({ ...p, score: res.data.score, myVote: res.data.myVote }));
    } catch {
      setPost((p) => ({ ...p, myVote: prevVote, score: prevScore }));
    }
  }

  async function handleCommentVote(commentId: string, clicked: -1 | 1) {
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent(`/community/post/${post.id}`)}`);
      return;
    }
    const current = comments.find((c) => c.id === commentId);
    if (!current) return;
    const prevVote = current.myVote;
    const prevScore = current.score;
    const nextVote: -1 | 0 | 1 = prevVote === clicked ? 0 : clicked;
    setComments((prev) =>
      prev.map((c) =>
        c.id === commentId ? { ...c, myVote: nextVote, score: prevScore + (nextVote - prevVote) } : c
      )
    );
    try {
      const res = await apiFetch<{ score: number; myVote: -1 | 0 | 1 }>("/api/votes", {
        method: "PUT",
        body: JSON.stringify({ target: "comment", id: commentId, value: nextVote }),
      });
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, score: res.data.score, myVote: res.data.myVote } : c
        )
      );
    } catch {
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, myVote: prevVote, score: prevScore } : c))
      );
    }
  }

  async function handleSavePostEdit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        body: JSON.stringify({ title: editTitle.trim(), body: editBody.trim() }),
      });
      setPost((p) => ({ ...p, title: editTitle.trim(), body: editBody.trim() }));
      setEditingPost(false);
      setFeedback({ type: "ok", text: "Post updated." });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not update post.",
      });
    }
  }

  async function handleDeletePost() {
    try {
      await apiFetch(`/api/posts/${post.id}`, { method: "DELETE" });
      router.push("/community");
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not delete post.",
      });
    }
  }

  async function handleToggleBookmark() {
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent(`/community/post/${post.id}`)}`);
      return;
    }
    const next = !post.bookmarked;
    setPost((p) => ({ ...p, bookmarked: next }));
    try {
      if (next) {
        await apiFetch("/api/bookmarks/posts", {
          method: "PUT",
          body: JSON.stringify({ postId: post.id }),
        });
      } else {
        await apiFetch(`/api/bookmarks/posts?postId=${encodeURIComponent(post.id)}`, {
          method: "DELETE",
        });
      }
    } catch {
      setPost((p) => ({ ...p, bookmarked: !next }));
    }
  }

  async function submitComment(bodyText: string, parentId?: string) {
    if (!viewerId) {
      router.push(`/login?next=${encodeURIComponent(`/community/post/${post.id}`)}`);
      return;
    }
    setSubmittingComment(true);
    setFeedback(null);
    try {
      await apiFetch(`/api/posts/${post.id}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: bodyText.trim(), parentId }),
      });
      const refreshed = await apiFetch<CommentItem[]>(`/api/posts/${post.id}/comments`);
      setComments(refreshed.data);
      setPost((p) => ({ ...p, comment_count: refreshed.data.length }));
      if (parentId) {
        setReplyingTo(null);
        setReplyBody("");
      } else {
        setNewComment("");
      }
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not post reply.",
      });
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleSaveCommentEdit(commentId: string) {
    try {
      await apiFetch(`/api/comments/${commentId}`, {
        method: "PATCH",
        body: JSON.stringify({ body: editCommentBody.trim() }),
      });
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, body: editCommentBody.trim() } : c))
      );
      setEditingCommentId(null);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not update comment.",
      });
    }
  }

  async function handleDeleteComment(commentId: string) {
    try {
      await apiFetch(`/api/comments/${commentId}`, { method: "DELETE" });
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not delete comment.",
      });
    }
  }

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reportingTarget) return;
    try {
      await apiFetch("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          target: reportingTarget.target,
          id: reportingTarget.id,
          reason: reportReason,
          details: reportDetails.trim() || undefined,
        }),
      });
      setReportingTarget(null);
      setReportDetails("");
      setFeedback({ type: "ok", text: "Report recorded for review." });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not submit report.",
      });
    }
  }

  function renderCommentNode(node: CommentNode, level = 0) {
    const indentClass = level > 0 ? "ml-4 border-l pl-4 sm:ml-6 sm:pl-5" : "";
    return (
      <div key={node.id} className={indentClass}>
        <div className="rounded-xl border bg-[var(--bg-surface)] p-4">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--fg-muted)]">
            {node.author?.username ? (
              <Link
                href={`/profile/${node.author.username}`}
                className="font-semibold text-[var(--fg-primary)] hover:underline"
              >
                @{node.author.username}
              </Link>
            ) : (
              <span>Member</span>
            )}
            <span>•</span>
            <time dateTime={node.created_at}>
              {new Date(node.created_at).toLocaleString()}
            </time>
          </div>

          {editingCommentId === node.id ? (
            <div className="mt-2 space-y-2">
              <textarea
                rows={3}
                value={editCommentBody}
                onChange={(e) => setEditCommentBody(e.target.value)}
                className="w-full rounded-lg border bg-[var(--bg-elevated)] p-2.5 text-sm"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveCommentEdit(node.id)}
                  className="rounded-md bg-[var(--accent-primary)] px-3 py-1 text-xs font-medium text-[var(--accent-primary-fg)]"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCommentId(null)}
                  className="rounded-md border px-3 py-1 text-xs"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--fg-secondary)]">
              {node.body}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[var(--fg-muted)]">
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                aria-label="Upvote comment"
                onClick={() => handleCommentVote(node.id, 1)}
                className={`rounded p-0.5 ${
                  node.myVote === 1 ? "text-[var(--accent-bronze)]" : "hover:text-[var(--fg-primary)]"
                }`}
              >
                <ArrowBigUp className="h-4 w-4" />
              </button>
              <span className="font-mono font-semibold text-[var(--fg-primary)]">{node.score}</span>
              <button
                type="button"
                aria-label="Downvote comment"
                onClick={() => handleCommentVote(node.id, -1)}
                className={`rounded p-0.5 ${
                  node.myVote === -1 ? "text-[var(--accent-crimson)]" : "hover:text-[var(--fg-primary)]"
                }`}
              >
                <ArrowBigDown className="h-4 w-4" />
              </button>
            </div>

            {!post.is_locked && (
              <button
                type="button"
                onClick={() => {
                  setReplyingTo((cur) => (cur === node.id ? null : node.id));
                  setReplyBody("");
                }}
                className="inline-flex items-center gap-1 hover:text-[var(--fg-primary)]"
              >
                <CornerDownRight className="h-3.5 w-3.5" /> Reply
              </button>
            )}

            {viewerId === node.author_id && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCommentId(node.id);
                    setEditCommentBody(node.body);
                  }}
                  className="inline-flex items-center gap-1 hover:text-[var(--fg-primary)]"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteComment(node.id)}
                  className="inline-flex items-center gap-1 hover:text-[var(--accent-crimson)]"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setReportingTarget({ target: "comment", id: node.id })}
              className="inline-flex items-center gap-1 hover:text-[var(--accent-crimson)]"
            >
              <Flag className="h-3.5 w-3.5" /> Report
            </button>
          </div>

          {replyingTo === node.id && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitComment(replyBody, node.id);
              }}
              className="mt-3 space-y-2 border-t pt-3"
            >
              <textarea
                rows={3}
                required
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder="Write a reasoned reply..."
                className="w-full rounded-lg border bg-[var(--bg-elevated)] p-2.5 text-sm"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={submittingComment}
                  className="rounded-md bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
                >
                  {submittingComment ? "Posting..." : "Post Reply"}
                </button>
                <button
                  type="button"
                  onClick={() => setReplyingTo(null)}
                  className="rounded-md border px-3 py-1.5 text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        {node.children.length > 0 && (
          <div className="mt-3 space-y-3">
            {node.children.map((child) => renderCommentNode(child, Math.min(level + 1, 5)))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link
          href={post.community ? `/community?community=${post.community.slug}` : "/community"}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {post.community ? `c/${post.community.slug}` : "Community"}
        </Link>
      </div>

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

      {/* Main Post Card */}
      <article className="arete-card rounded-2xl p-6 sm:p-8">
        <div className="flex gap-5">
          <div className="flex flex-col items-center gap-1 pt-1">
            <button
              type="button"
              aria-label="Upvote post"
              onClick={() => handlePostVote(1)}
              className={`rounded-md p-1.5 ${
                post.myVote === 1
                  ? "bg-[var(--accent-bronze-soft)] text-[var(--accent-bronze)]"
                  : "text-[var(--fg-muted)] hover:bg-[var(--bg-muted)]"
              }`}
            >
              <ArrowBigUp className="h-6 w-6" />
            </button>
            <span className="font-mono text-sm font-semibold text-[var(--fg-primary)]">
              {post.score}
            </span>
            <button
              type="button"
              aria-label="Downvote post"
              onClick={() => handlePostVote(-1)}
              className={`rounded-md p-1.5 ${
                post.myVote === -1
                  ? "bg-[var(--accent-crimson)]/15 text-[var(--accent-crimson)]"
                  : "text-[var(--fg-muted)] hover:bg-[var(--bg-muted)]"
              }`}
            >
              <ArrowBigDown className="h-6 w-6" />
            </button>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--fg-muted)]">
              {post.community && (
                <Link
                  href={`/community?community=${post.community.slug}`}
                  className="font-semibold text-[var(--accent-bronze)] hover:underline"
                >
                  c/{post.community.slug}
                </Link>
              )}
              <span>•</span>
              {post.author?.username ? (
                <Link href={`/profile/${post.author.username}`} className="hover:underline">
                  @{post.author.username}
                </Link>
              ) : (
                <span>Member</span>
              )}
              <span>•</span>
              <time dateTime={post.created_at}>
                {new Date(post.created_at).toLocaleString()}
              </time>
              {post.is_locked && (
                <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-muted)] px-2 py-0.5 text-[10px]">
                  <Lock className="h-3 w-3" /> Thread Locked
                </span>
              )}
            </div>

            {editingPost ? (
              <form onSubmit={handleSavePostEdit} className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-base font-medium"
                />
                <textarea
                  rows={5}
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
                  >
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPost(false)}
                    className="rounded-lg border px-4 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h1 className="font-display mt-3 text-2xl text-[var(--fg-primary)] sm:text-3xl">
                  {post.title}
                </h1>
                {post.kind === "link" && post.url && (
                  <a
                    href={post.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex max-w-full items-center gap-2 rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2 font-mono text-xs text-[var(--accent-primary)] hover:underline"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0" />
                    <span className="truncate">{post.url}</span>
                  </a>
                )}
                {post.body && (
                  <div className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[var(--fg-secondary)]">
                    {post.body}
                  </div>
                )}
              </>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-5 border-t pt-4 text-xs text-[var(--fg-muted)]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--fg-primary)]">
                <MessageSquare className="h-4 w-4" />
                {comments.length} {comments.length === 1 ? "Reply" : "Replies"}
              </span>
              <button
                type="button"
                onClick={handleToggleBookmark}
                className={`inline-flex items-center gap-1.5 ${
                  post.bookmarked ? "font-semibold text-[var(--accent-bronze)]" : "hover:text-[var(--fg-primary)]"
                }`}
              >
                <Bookmark className="h-4 w-4" />
                {post.bookmarked ? "Saved" : "Save"}
              </button>
              {viewerId === post.author_id && !editingPost && (
                <>
                  <button
                    type="button"
                    onClick={() => setEditingPost(true)}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--fg-primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={handleDeletePost}
                    className="inline-flex items-center gap-1.5 hover:text-[var(--accent-crimson)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setReportingTarget({ target: "post", id: post.id })}
                className="inline-flex items-center gap-1.5 hover:text-[var(--accent-crimson)]"
              >
                <Flag className="h-3.5 w-3.5" /> Report
              </button>
            </div>
          </div>
        </div>
      </article>

      {/* Report Drawer */}
      {reportingTarget && (
        <form
          onSubmit={handleReportSubmit}
          className="mt-4 rounded-2xl border bg-[var(--bg-surface)] p-5 text-xs"
        >
          <p className="mb-3 font-semibold text-[var(--fg-primary)]">
            Submit Moderation Report ({reportingTarget.target})
          </p>
          <div className="flex flex-wrap gap-3">
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="rounded-lg border bg-[var(--bg-elevated)] px-3 py-2"
            >
              <option value="spam">Spam</option>
              <option value="misinformation">Factual inaccuracy</option>
              <option value="harassment">Harassment</option>
              <option value="off_topic">Off-topic</option>
              <option value="other">Other</option>
            </select>
            <input
              type="text"
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Explain why this needs review..."
              className="min-w-[200px] flex-1 rounded-lg border bg-[var(--bg-elevated)] px-3 py-2"
            />
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent-crimson)] px-4 py-2 font-semibold text-white"
            >
              Submit Report
            </button>
            <button
              type="button"
              onClick={() => setReportingTarget(null)}
              className="rounded-lg border px-4 py-2"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Reply Composer */}
      {!post.is_locked && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitComment(newComment);
          }}
          className="mt-8 rounded-2xl border bg-[var(--bg-surface)] p-5"
        >
          <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--fg-muted)]">
            Contribute to the Discussion
          </label>
          {viewerId ? (
            <>
              <textarea
                rows={4}
                required
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Offer an argument, primary source, or counterpoint..."
                className="w-full rounded-xl border bg-[var(--bg-elevated)] p-3.5 text-sm text-[var(--fg-primary)]"
              />
              <div className="mt-3 flex justify-end">
                <button
                  type="submit"
                  disabled={submittingComment}
                  className="rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50"
                >
                  {submittingComment ? "Publishing..." : "Publish Reply"}
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-[var(--fg-secondary)]">
              <Link
                href={`/login?next=${encodeURIComponent(`/community/post/${post.id}`)}`}
                className="font-semibold text-[var(--accent-bronze)] underline"
              >
                Sign in
              </Link>{" "}
              to reply or vote in this thread.
            </p>
          )}
        </form>
      )}

      {/* Comment Tree */}
      <section className="mt-8 space-y-4">
        <h2 className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--fg-muted)]">
          Discussion Thread ({comments.length})
        </h2>
        {tree.length === 0 ? (
          <p className="rounded-2xl border bg-[var(--bg-surface)] p-6 text-sm text-[var(--fg-muted)]">
            No replies yet. Add the first considered response above.
          </p>
        ) : (
          <div className="space-y-4">{tree.map((node) => renderCommentNode(node))}</div>
        )}
      </section>
    </div>
  );
}
