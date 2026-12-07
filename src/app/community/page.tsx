import React from "react";
import { getSafeServerDb, getViewerSummary, hasSupabaseEnv } from "@/lib/server-data";
import {
  CommunityFeedClient,
  type AnnouncementItem,
  type CommunitySummary,
  type PostItem,
} from "@/components/community/CommunityFeedClient";

export const dynamic = "force-dynamic";

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ community?: string; sort?: string }>;
}) {
  const sp = await searchParams;
  const communitySlug = sp.community?.trim() ?? "";
  const sort: "new" | "top" = sp.sort === "top" ? "top" : "new";

  const [db, viewer] = await Promise.all([getSafeServerDb(), getViewerSummary()]);

  let communities: CommunitySummary[] = [];
  let posts: PostItem[] = [];
  let hasMore = false;
  let announcements: AnnouncementItem[] = [];

  if (db) {
    const { data: commRows } = await db
      .from("communities")
      .select("id, slug, name, description, is_official, members:community_members(count)")
      .order("is_official", { ascending: false })
      .order("name");

    let joinedSet = new Set<string>();
    if (viewer) {
      const { data: mine } = await db
        .from("community_members")
        .select("community_id")
        .eq("user_id", viewer.userId);
      joinedSet = new Set((mine ?? []).map((r) => r.community_id));
    }

    communities = (commRows ?? []).map((c) => {
      const counts = (c.members as unknown as { count: number }[]) ?? [];
      return {
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        is_official: c.is_official,
        members: counts[0]?.count ?? 0,
        joined: joinedSet.has(c.id),
      };
    });

    const pageSize = 20;
    let q = db
      .from("posts")
      .select(
        "id, kind, title, body, url, score, comment_count, is_locked, status, created_at, author_id, community:communities!inner(slug, name), author:profiles!author_id(username, display_name, avatar_url)"
      )
      .eq("status", "visible")
      .order(sort === "top" ? "score" : "created_at", { ascending: false })
      .range(0, pageSize);

    if (communitySlug) {
      q = q.eq("community.slug", communitySlug);
    }

    const { data: postRows } = await q;
    const rawPosts = (postRows ?? []) as unknown as Array<Omit<PostItem, "myVote">>;
    hasMore = rawPosts.length > pageSize;
    const trimmed = hasMore ? rawPosts.slice(0, pageSize) : rawPosts;

    let voteMap = new Map<string, -1 | 1>();
    if (viewer && trimmed.length > 0) {
      const { data: votes } = await db
        .from("post_votes")
        .select("post_id, value")
        .eq("user_id", viewer.userId)
        .in(
          "post_id",
          trimmed.map((p) => p.id)
        );
      voteMap = new Map(
        (votes ?? []).map((v) => [v.post_id, v.value as -1 | 1])
      );
    }

    posts = trimmed.map((p) => ({
      ...p,
      myVote: voteMap.get(p.id) ?? 0,
    }));

    const { data: annRows } = await db
      .from("announcements")
      .select("id, title, body, published_at")
      .not("published_at", "is", null)
      .order("published_at", { ascending: false })
      .limit(2);
    announcements = (annRows ?? []) as AnnouncementItem[];
  }

  return (
    <CommunityFeedClient
      initialCommunities={communities}
      initialPosts={posts}
      initialHasMore={hasMore}
      initialCommunitySlug={communitySlug}
      initialSort={sort}
      initialAnnouncements={announcements}
      viewerId={viewer?.userId ?? null}
      hasSupabaseEnv={hasSupabaseEnv()}
    />
  );
}
