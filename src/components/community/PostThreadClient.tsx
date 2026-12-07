'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowBigDown, ArrowBigUp, MessageSquare, Reply } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

interface CommentNode {
  id: string;
  parent_id: string | null;
  body: string;
  score: number;
  created_at: string;
  profiles?: { username: string; display_name: string } | null;
}

export default function PostThreadClient({ postId }: { postId: string }) {
  const [post, setPost] = useState<{
    id: string;
    title: string;
    body: string;
    link_url: string | null;
    score: number;
    created_at: string;
    communities?: { name: string } | null;
    profiles?: { display_name: string } | null;
  } | null>(null);
  const [comments, setComments] = useState<CommentNode[]>([]);
  const [newComment, setNewComment] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadThread = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      const { data: postRow } = await supabase
        .from('posts')
        .select('*, communities(name), profiles(display_name)')
        .eq('id', postId)
        .maybeSingle();
      if (postRow) setPost(postRow);
    }

    const res = await fetch(`/api/comments?postId=${encodeURIComponent(postId)}`);
    if (res.ok) {
      const data = await res.json();
      setComments(data.comments ?? []);
    }
  }, [postId]);

  useEffect(() => {
    let active = true;
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      supabase
        .from('posts')
        .select('*, communities(name), profiles(display_name)')
        .eq('id', postId)
        .maybeSingle()
        .then(({ data: postRow }: { data: typeof post }) => {
          if (active && postRow) setPost(postRow);
        });
    }

    fetch(`/api/comments?postId=${encodeURIComponent(postId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setComments(data.comments ?? []);
      });

    return () => {
      active = false;
    };
  }, [postId]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`post-comments:${postId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'comments', filter: `post_id=eq.${postId}` },
        () => {
          loadThread();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [postId, loadThread]);

  async function submitComment(parentId: string | null, bodyText: string) {
    setFeedback(null);
    const res = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post_id: postId, parent_id: parentId, body: bodyText }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setFeedback(json.error ?? 'Sign in required to comment.');
      return;
    }
    setNewComment('');
    setReplyTo(null);
    setReplyBody('');
    loadThread();
  }

  async function voteComment(commentId: string, val: 1 | -1) {
    await fetch('/api/votes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_type: 'comment', target_id: commentId, vote_value: val }),
    });
    loadThread();
  }

  function renderTree(parentId: string | null = null, depth = 0) {
    const children = comments.filter((c) => c.parent_id === parentId);
    return children.map((c) => (
      <div
        key={c.id}
        className={`mt-3 ${depth > 0 ? 'ml-4 border-l-2 border-[var(--border-subtle)] pl-4' : ''}`}
      >
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs">
          <div className="flex items-center justify-between font-mono text-[11px] text-[var(--fg-muted)]">
            <span>{c.profiles?.display_name ?? 'Scholar'}</span>
            <span>{new Date(c.created_at).toLocaleString()}</span>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--fg-primary)]">
            {c.body}
          </p>
          <div className="mt-2.5 flex items-center gap-3 text-[11px] text-[var(--fg-muted)]">
            <button type="button" onClick={() => voteComment(c.id, 1)} className="hover:text-[var(--accent-bronze)]">
              <ArrowBigUp className="inline h-4 w-4" />
            </button>
            <span className="font-mono font-semibold text-[var(--fg-primary)]">{c.score}</span>
            <button type="button" onClick={() => voteComment(c.id, -1)} className="hover:text-[var(--accent-crimson)]">
              <ArrowBigDown className="inline h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}
              className="inline-flex items-center gap-1 hover:text-[var(--fg-primary)]"
            >
              <Reply className="h-3.5 w-3.5" />
              <span>Reply</span>
            </button>
          </div>

          {replyTo === c.id && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitComment(c.id, replyBody);
              }}
              className="mt-3 space-y-2"
            >
              <textarea
                rows={2}
                required
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder="Write a reply..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
              >
                Post Reply
              </button>
            </form>
          )}
        </div>
        {renderTree(c.id, depth + 1)}
      </div>
    ));
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link href="/community" className="font-mono text-xs text-[var(--fg-muted)] hover:underline">
        ← Back to Community
      </Link>

      {post && (
        <article className="arete-card mt-4 rounded-2xl p-6 sm:p-8">
          <p className="font-mono text-xs text-[var(--accent-bronze)]">
            {post.communities?.name ?? 'ARETE'} • {post.profiles?.display_name ?? 'Scholar'}
          </p>
          <h1 className="font-display mt-2 text-3xl text-[var(--fg-primary)] sm:text-4xl">
            {post.title}
          </h1>
          {post.body && (
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[var(--fg-secondary)]">
              {post.body}
            </p>
          )}
        </article>
      )}

      <section className="mt-8">
        <h2 className="font-display flex items-center gap-2 text-2xl text-[var(--fg-primary)]">
          <MessageSquare className="h-5 w-5 text-[var(--accent-bronze)]" />
          <span>Comments ({comments.length})</span>
        </h2>

        {feedback && (
          <p className="mt-3 rounded-lg bg-[var(--accent-bronze-soft)] px-3 py-2 text-xs">
            {feedback}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitComment(null, newComment);
          }}
          className="arete-card mt-4 space-y-3 rounded-2xl p-5"
        >
          <textarea
            rows={3}
            required
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Contribute a thoughtful comment..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)]"
          >
            Add Comment
          </button>
        </form>

        <div className="mt-4">{renderTree(null, 0)}</div>
      </section>
    </div>
  );
}
