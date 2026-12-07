"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface LessonBm {
  lesson_id: string;
  note: string | null;
  created_at: string;
  lesson: { id: string; slug: string; title: string; summary: string | null } | null;
}

interface PostBm {
  post_id: string;
  created_at: string;
  post: { id: string; title: string; score: number; community: { slug: string; name: string } | null } | null;
}

export default function BookmarksPage() {
  const [lessons, setLessons] = useState<LessonBm[]>([]);
  const [posts, setPosts] = useState<PostBm[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [lRes, pRes] = await Promise.all([
        apiFetch<LessonBm[]>("/api/bookmarks"),
        apiFetch<PostBm[]>("/api/bookmarks/posts"),
      ]);
      setLessons(lRes.data ?? []);
      setPosts(pRes.data ?? []);
    } catch {
      // handled cleanly by empty UI or proxy auth
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function removeLesson(lessonId: string) {
    await apiFetch(`/api/bookmarks?lessonId=${encodeURIComponent(lessonId)}`, { method: "DELETE" });
    load();
  }

  async function removePost(postId: string) {
    await apiFetch(`/api/bookmarks/posts?postId=${encodeURIComponent(postId)}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="border-b border-[var(--border-subtle)] pb-5">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
          <Bookmark className="h-4 w-4" />
          <span>Saved Library</span>
        </div>
        <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)]">Your Bookmarks</h1>
      </header>

      {loading ? (
        <div className="mt-8 h-60 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section className="arete-card rounded-2xl p-6">
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">Saved Lessons</h2>
            {lessons.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--fg-muted)]">No saved lessons yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {lessons.map((bm) => (
                  <li key={bm.lesson_id} className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
                    <div>
                      <Link href={`/learn/${bm.lesson_id}`} className="font-semibold text-[var(--fg-primary)] hover:underline">
                        {bm.lesson?.title ?? "Saved Lesson"}
                      </Link>
                      {bm.lesson?.summary && <p className="mt-1 text-[var(--fg-secondary)]">{bm.lesson.summary}</p>}
                    </div>
                    <button type="button" onClick={() => removeLesson(bm.lesson_id)} aria-label="Remove bookmark" className="text-[var(--accent-crimson)]">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="arete-card rounded-2xl p-6">
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">Saved Discussions</h2>
            {posts.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--fg-muted)]">No saved posts yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {posts.map((bm) => (
                  <li key={bm.post_id} className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
                    <div>
                      <Link href={`/community/post/${bm.post_id}`} className="font-semibold text-[var(--fg-primary)] hover:underline">
                        {bm.post?.title ?? "Saved Post"}
                      </Link>
                      {bm.post?.community && <p className="mt-1 font-mono text-[10px] text-[var(--fg-muted)]">{bm.post.community.name}</p>}
                    </div>
                    <button type="button" onClick={() => removePost(bm.post_id)} aria-label="Remove saved post" className="text-[var(--accent-crimson)]">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
