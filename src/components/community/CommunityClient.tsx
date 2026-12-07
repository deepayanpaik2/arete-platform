'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowBigDown,
  ArrowBigUp,
  ExternalLink,
  Flag,
  Megaphone,
  MessageSquare,
  PlusCircle,
  Search,
  Users,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { COMMUNITY_CURATED_SUBREDDITS } from '@/data/domain-knowledge-guides';

interface CommunityItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  banner_color: string;
  member_count: number;
}

interface PostItem {
  id: string;
  community_id: string;
  title: string;
  post_type: 'text' | 'link';
  body: string;
  link_url: string | null;
  score: number;
  comments_count: number;
  created_at: string;
  communities?: { id: string; slug: string; name: string; banner_color: string } | null;
  profiles?: { username: string; display_name: string } | null;
}

export function CommunityClient({ isLiveDatabase }: { isLiveDatabase: boolean }) {
  const searchParams = useSearchParams();
  const initialComm = searchParams.get('c') ?? '';

  const [communities, setCommunities] = useState<CommunityItem[]>([]);
  const [selectedComm, setSelectedComm] = useState(initialComm);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [sort, setSort] = useState<'newest' | 'popular' | 'relevant'>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [announcements, setAnnouncements] = useState<
    Array<{ id: string; title: string; body: string; priority: string }>
  >([]);
  const [showCreate, setShowCreate] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postType, setPostType] = useState<'text' | 'link'>('text');
  const [postBody, setPostBody] = useState('');
  const [postLink, setPostLink] = useState('');
  const [postCommId, setPostCommId] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    const [commRes, postRes] = await Promise.all([
      fetch('/api/communities'),
      fetch(
        `/api/posts?community=${encodeURIComponent(selectedComm)}&sort=${sort}&q=${encodeURIComponent(
          searchQuery
        )}`
      ),
    ]);

    if (commRes.ok) {
      const cData = await commRes.json();
      setCommunities(cData.communities ?? []);
      if (!postCommId && cData.communities?.[0]) {
        setPostCommId(cData.communities[0].id);
      }
    }
    if (postRes.ok) {
      const pData = await postRes.json();
      setPosts(pData.posts ?? []);
    }
    setLoading(false);
  }, [selectedComm, sort, searchQuery, postCommId]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/communities'),
      fetch(
        `/api/posts?community=${encodeURIComponent(selectedComm)}&sort=${sort}&q=${encodeURIComponent(
          searchQuery
        )}`
      ),
    ]).then(async ([commRes, postRes]) => {
      if (!active) return;
      if (commRes.ok) {
        const cData = await commRes.json();
        if (active) {
          setCommunities(cData.communities ?? []);
          setPostCommId((prev) => prev || cData.communities?.[0]?.id || '');
        }
      }
      if (postRes.ok) {
        const pData = await postRes.json();
        if (active) setPosts(pData.posts ?? []);
      }
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [selectedComm, sort, searchQuery]);

  // Supabase Realtime subscription for posts & active announcements
  useEffect(() => {
    if (!isLiveDatabase) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    supabase
      .from('announcements')
      .select('id, title, body, priority')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(3)
      .then(({ data }: { data: Array<{ id: string; title: string; body: string; priority: string }> | null }) => {
        if (data) setAnnouncements(data);
      });

    const channel = supabase
      .channel('community-feed')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'posts' },
        () => {
          loadData();
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'posts' },
        (payload: { new: { id: string; score: number; comments_count: number; status: string } }) => {
          setPosts((prev) =>
            prev
              .filter((p) => (payload.new.id === p.id ? payload.new.status === 'active' : true))
              .map((p) =>
                p.id === payload.new.id
                  ? {
                      ...p,
                      score: payload.new.score,
                      comments_count: payload.new.comments_count,
                    }
                  : p
              )
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'announcements' },
        (payload: { new: { id: string; title: string; body: string; priority: string } }) => {
          setAnnouncements((prev) =>
            prev.some((a) => a.id === payload.new.id) ? prev : [payload.new, ...prev].slice(0, 3)
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isLiveDatabase, loadData]);

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        community_id: postCommId,
        title: postTitle,
        post_type: postType,
        body: postBody,
        link_url: postType === 'link' ? postLink : '',
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setFeedback(json.error ?? 'Sign in required to publish posts.');
      return;
    }
    setPostTitle('');
    setPostBody('');
    setPostLink('');
    setShowCreate(false);
    setFeedback('Discussion published.');
    loadData();
  }

  async function handleVote(postId: string, voteValue: 1 | -1) {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, score: p.score + voteValue } : p))
    );
    const res = await fetch('/api/votes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_type: 'post', target_id: postId, vote_value: voteValue }),
    });
    if (!res.ok) {
      setFeedback('Sign in required to vote on discussions.');
      loadData();
    }
  }

  async function handleJoinCommunity(communityId: string) {
    const res = await fetch('/api/communities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ community_id: communityId }),
    });
    if (!res.ok) {
      setFeedback('Sign in required to join communities.');
      return;
    }
    const json = await res.json();
    setFeedback(json.joined ? 'Joined community.' : 'Left community.');
    loadData();
  }

  async function handleReport(postId: string) {
    const reason = window.prompt('Reason for reporting this post:');
    if (!reason || reason.trim().length < 3) return;
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_type: 'post', target_id: postId, reason }),
    });
    setFeedback(res.ok ? 'Report submitted to moderators.' : 'Sign in required to report posts.');
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {announcements.length > 0 && (
        <div className="mb-6 space-y-2">
          {announcements.map((a) => (
            <div
              key={a.id}
              className="flex items-start gap-3 rounded-xl border border-[var(--accent-bronze)]/40 bg-[var(--accent-bronze-soft)] p-3.5 text-xs"
            >
              <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-bronze)]" />
              <div>
                <p className="font-semibold text-[var(--fg-primary)]">{a.title}</p>
                <p className="text-[var(--fg-secondary)]">{a.body}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Communities Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="arete-card rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-[var(--fg-primary)]">Communities</h2>
              <button
                type="button"
                onClick={() => setSelectedComm('')}
                className="text-xs font-medium text-[var(--accent-bronze)] hover:underline"
              >
                All Feeds
              </button>
            </div>
            <ul className="mt-4 space-y-2">
              {communities.map((c) => (
                <li
                  key={c.slug}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs transition ${
                    selectedComm === c.slug
                      ? 'border-[var(--accent-bronze)] bg-[var(--accent-bronze-soft)]'
                      : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedComm(c.slug)}
                    className="flex-1 text-left"
                  >
                    <p className="font-semibold text-[var(--fg-primary)]">{c.name}</p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--fg-muted)]">
                      {c.member_count} members
                    </p>
                  </button>
                  {isLiveDatabase && !c.id.includes('-') === false && (
                    <button
                      type="button"
                      onClick={() => handleJoinCommunity(c.id)}
                      className="rounded-lg border border-[var(--border-strong)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--bg-surface)]"
                    >
                      <Users className="inline h-3 w-3 mr-1" />
                      Join
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Best Intellectual Subreddits */}
          <div className="arete-card rounded-2xl p-5">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-bronze)]">
              Curated Best Discussions Across Reddit
            </h3>
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">
              High-rigor external forums paired with{' '}
              {selectedComm ? `ARETE / ${selectedComm}` : 'ARETE communities'}:
            </p>
            <ul className="mt-3 space-y-2.5 text-xs">
              {(selectedComm && COMMUNITY_CURATED_SUBREDDITS[selectedComm]
                ? COMMUNITY_CURATED_SUBREDDITS[selectedComm]
                : Object.values(COMMUNITY_CURATED_SUBREDDITS).flat().slice(0, 6)
              ).map((sub) => (
                <li
                  key={sub.name}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3"
                >
                  <a
                    href={sub.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--fg-primary)] hover:underline"
                  >
                    <span>{sub.name}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <p className="mt-0.5 text-[var(--fg-secondary)]">{sub.why}</p>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Main Discussion Feed */}
        <div className="space-y-5 lg:col-span-8">
          <div className="arete-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search discussions..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2 pl-9 pr-3 text-xs"
              />
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              aria-label="Sort posts"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
            >
              <option value="newest">Newest</option>
              <option value="popular">Popular</option>
              <option value="relevant">Most Discussed</option>
            </select>

            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)]"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>New Post</span>
            </button>
          </div>

          {feedback && (
            <p className="rounded-xl bg-[var(--accent-bronze-soft)] px-4 py-2.5 text-xs text-[var(--fg-primary)]">
              {feedback}
            </p>
          )}

          {showCreate && (
            <form onSubmit={handleCreatePost} className="arete-card space-y-4 rounded-2xl p-6">
              <h3 className="font-display text-2xl text-[var(--fg-primary)]">
                Start a Discussion
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={postCommId}
                  onChange={(e) => setPostCommId(e.target.value)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  {communities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={postType}
                  onChange={(e) => setPostType(e.target.value as 'text' | 'link')}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <option value="text">Text Post</option>
                  <option value="link">Link Post</option>
                </select>
              </div>
              <input
                type="text"
                required
                minLength={5}
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="Clear, descriptive discussion title..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
              />
              {postType === 'link' && (
                <input
                  type="url"
                  required
                  value={postLink}
                  onChange={(e) => setPostLink(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
                />
              )}
              <textarea
                rows={4}
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                placeholder="Present your reasoning, primary evidence, or questions..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
              >
                Publish Discussion
              </button>
            </form>
          )}

          {loading ? (
            <div className="h-48 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />
          ) : posts.length === 0 ? (
            <div className="arete-card rounded-2xl p-8 text-center">
              <p className="font-display text-2xl text-[var(--fg-primary)]">
                {isLiveDatabase ? 'No discussions here yet' : 'Connect Supabase for Live Discussions'}
              </p>
              <p className="mt-2 text-xs text-[var(--fg-secondary)]">
                {isLiveDatabase
                  ? 'Start the first evidence-based conversation in this community.'
                  : 'Community threads, nested replies, real-time upvotes, and moderation require an active Supabase PostgreSQL connection.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <article key={post.id} className="arete-card flex gap-4 rounded-2xl p-5">
                  <div className="flex flex-col items-center gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handleVote(post.id, 1)}
                      aria-label="Upvote post"
                      className="rounded p-1 text-[var(--fg-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--accent-bronze)]"
                    >
                      <ArrowBigUp className="h-5 w-5" />
                    </button>
                    <span className="font-mono text-xs font-semibold text-[var(--fg-primary)]">
                      {post.score}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleVote(post.id, -1)}
                      aria-label="Downvote post"
                      className="rounded p-1 text-[var(--fg-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--accent-crimson)]"
                    >
                      <ArrowBigDown className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[var(--fg-muted)]">
                      <span className="font-semibold text-[var(--accent-bronze)]">
                        {post.communities?.name ?? 'ARETE'}
                      </span>
                      <span>•</span>
                      <span>by {post.profiles?.display_name ?? 'Scholar'}</span>
                      <span>•</span>
                      <span>{new Date(post.created_at).toLocaleDateString()}</span>
                    </div>

                    <Link
                      href={`/community/post/${post.id}`}
                      className="mt-1.5 block text-lg font-semibold text-[var(--fg-primary)] hover:underline"
                    >
                      {post.title}
                    </Link>

                    {post.link_url && (
                      <a
                        href={post.link_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-xs text-[var(--accent-primary)] hover:underline"
                      >
                        <span>{post.link_url}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}

                    {post.body && (
                      <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[var(--fg-secondary)]">
                        {post.body}
                      </p>
                    )}

                    <div className="mt-3 flex items-center gap-4 text-xs text-[var(--fg-muted)]">
                      <Link
                        href={`/community/post/${post.id}`}
                        className="inline-flex items-center gap-1 hover:text-[var(--fg-primary)]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>{post.comments_count} comments</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleReport(post.id)}
                        className="inline-flex items-center gap-1 hover:text-[var(--accent-crimson)]"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        <span>Report</span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
