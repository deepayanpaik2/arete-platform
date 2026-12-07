import React from "react";
import { notFound } from "next/navigation";
import { getSafeServerDb, getViewerSummary, hasSupabaseEnv } from "@/lib/server-data";
import {
  PostDetailClient,
  type CommentItem,
} from "@/components/community/PostDetailClient";
import type { PostItem } from "@/components/community/CommunityFeedClient";

export const dynamic = "force-dynamic";

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [db, viewer] = await Promise.all([getSafeServerDb(), getViewerSummary()]);

  if (!db) notFound();

  const { data: postRow } = await db
    .from("posts")
    .select(
      "id, kind, title, body, url, score, comment_count, is_locked, status, created_at, author_id, community:communities(slug, name), author:profiles!author_id(username, display_name, avatar_url)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!postRow) notFound();

  let myVote: -1 | 0 | 1 = 0;
  let bookmarked = false;
  if (viewer) {
    const [voteRes, bmRes] = await Promise.all([
      db
        .from("post_votes")
        .select("value")
        .eq("post_id", id)
        .eq("user_id", viewer.userId)
        .maybeSingle(),
      db
        .from("post_bookmarks")
        .select("post_id")
        .eq("post_id", id)
        .eq("user_id", viewer.userId)
        .maybeSingle(),
    ]);
    myVote = (voteRes.data?.value as -1 | 1 | undefined) ?? 0;
    bookmarked = Boolean(bmRes.data);
  }

  const { data: commentRows } = await db
    .from("comments")
    .select(
      "id, parent_id, depth, body, score, status, created_at, author_id, author:profiles!author_id(username, display_name, avatar_url)"
    )
    .eq("post_id", id)
    .eq("status", "visible")
    .order("created_at", { ascending: true });

  const rawComments = (commentRows ?? []) as unknown as Array<Omit<CommentItem, "myVote">>;
  let commentVotes = new Map<string, -1 | 1>();
  if (viewer && rawComments.length > 0) {
    const { data: cv } = await db
      .from("comment_votes")
      .select("comment_id, value")
      .eq("user_id", viewer.userId)
      .in(
        "comment_id",
        rawComments.map((c) => c.id)
      );
    commentVotes = new Map((cv ?? []).map((v) => [v.comment_id, v.value as -1 | 1]));
  }

  const comments: CommentItem[] = rawComments.map((c) => ({
    ...c,
    myVote: commentVotes.get(c.id) ?? 0,
  }));

  const post = {
    ...(postRow as unknown as Omit<PostItem, "myVote">),
    myVote,
    bookmarked,
  };

  return (
    <PostDetailClient
      initialPost={post}
      initialComments={comments}
      viewerId={viewer?.userId ?? null}
      hasSupabaseEnv={hasSupabaseEnv()}
    />
  );
}
