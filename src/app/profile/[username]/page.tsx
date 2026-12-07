import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, Flame, Lock, MessageSquare, Settings, Shield, Users } from "lucide-react";
import { getSafeServerDb, getViewerSummary } from "@/lib/server-data";
import { ProfileFollowButton } from "@/components/profile/ProfileFollowButton";

export const dynamic = "force-dynamic";

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const decodedUsername = decodeURIComponent(username);
  const [db, viewer] = await Promise.all([getSafeServerDb(), getViewerSummary()]);

  if (!db) notFound();

  const { data: profile } = await db
    .from("profiles")
    .select("id, username, display_name, bio, avatar_url, visibility, plan, created_at")
    .eq("username", decodedUsername)
    .maybeSingle();

  if (!profile) notFound();

  const isOwner = viewer?.userId === profile.id;
  if (profile.visibility === "private" && !isOwner) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <Lock className="mx-auto h-8 w-8 text-[var(--fg-muted)]" />
        <h1 className="font-display mt-4 text-3xl text-[var(--fg-primary)]">
          @{profile.username}
        </h1>
        <p className="mt-2 text-sm text-[var(--fg-secondary)]">
          This member has set their profile visibility to private.
        </p>
      </div>
    );
  }

  const [postsRes, ansCountRes, commCountRes, statsRes, completedRes, rolesRes, followRes] = await Promise.all([
    db
      .from("posts")
      .select("id, title, score, comment_count, created_at, community:communities(slug, name)")
      .eq("author_id", profile.id)
      .eq("status", "visible")
      .order("created_at", { ascending: false })
      .limit(10),
    db
      .from("answers")
      .select("id", { count: "exact", head: true })
      .eq("author_id", profile.id)
      .eq("status", "visible"),
    db
      .from("community_members")
      .select("community_id", { count: "exact", head: true })
      .eq("user_id", profile.id),
    db
      .from("learning_streaks")
      .select("current_streak, longest_streak")
      .eq("user_id", profile.id)
      .maybeSingle(),
    db
      .from("completed_lessons")
      .select("lesson_id", { count: "exact", head: true })
      .eq("user_id", profile.id),
    db
      .from("user_roles")
      .select("role")
      .eq("user_id", profile.id),
    viewer && !isOwner
      ? db
          .from("user_follows")
          .select("follower_id")
          .eq("follower_id", viewer.userId)
          .eq("followee_id", profile.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const memberRoles = (rolesRes.data ?? []).map((r) => String(r.role));
  const roleBadge = memberRoles.includes("admin")
    ? "admin"
    : memberRoles.includes("editor")
      ? "editor"
      : "member";

  const posts = (postsRes.data ?? []) as unknown as Array<{
    id: string;
    title: string;
    score: number;
    comment_count: number;
    created_at: string;
    community: { slug: string; name: string } | null;
  }>;

  const streak = statsRes.data?.current_streak ?? 0;
  const longestStreak = statsRes.data?.longest_streak ?? 0;
  const completedLessons = completedRes.count ?? 0;
  const answerCount = ansCountRes.count ?? 0;
  const communityCount = commCountRes.count ?? 0;
  const isFollowing = Boolean(followRes.data);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      {/* Header Card */}
      <section className="arete-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded bg-[var(--accent-bronze-soft)] px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-bronze)]">
                {roleBadge}
              </span>
              <span className="font-mono text-xs text-[var(--fg-muted)]">
                @{profile.username}
              </span>
            </div>
            <h1 className="font-display mt-2 text-3xl text-[var(--fg-primary)] sm:text-4xl">
              {profile.display_name || profile.username}
            </h1>
            {profile.bio && (
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--fg-secondary)]">
                {profile.bio}
              </p>
            )}
          </div>

          <div className="shrink-0">
            {isOwner ? (
              <Link
                href="/settings"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
              >
                <Settings className="h-4 w-4" />
                Edit Profile &amp; Privacy
              </Link>
            ) : (
              <ProfileFollowButton
                targetUserId={profile.id}
                initialFollowing={isFollowing}
                viewerSignedIn={Boolean(viewer)}
                username={profile.username}
              />
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-6 border-t pt-5 font-mono text-xs text-[var(--fg-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <Flame className="h-4 w-4 text-[var(--accent-bronze)]" />
            {streak} day streak
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Award className="h-4 w-4 text-[var(--accent-bronze)]" />
            {completedLessons} lessons completed (best streak {longestStreak}d)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Shield className="h-4 w-4 text-[var(--accent-viridian)]" />
            Visibility: {profile.visibility}
          </span>
        </div>
      </section>

      {/* Two-Column Contributions */}
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border bg-[var(--bg-surface)] p-6">
          <h2 className="font-display text-xl text-[var(--fg-primary)]">Published Posts</h2>
          {posts.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--fg-muted)]">No published posts yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {posts.map((p) => (
                <li key={p.id} className="border-b pb-3 last:border-b-0 last:pb-0">
                  <Link
                    href={`/community/post/${p.id}`}
                    className="block text-sm font-medium text-[var(--fg-primary)] hover:text-[var(--accent-bronze)]"
                  >
                    {p.title}
                  </Link>
                  <p className="mt-1 font-mono text-[11px] text-[var(--fg-muted)]">
                    {p.community ? `c/${p.community.slug}` : "Community"} • {p.score} votes •{" "}
                    {p.comment_count} replies
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border bg-[var(--bg-surface)] p-6">
          <h2 className="font-display text-xl text-[var(--fg-primary)]">
            Submitted Answers &amp; Communities
          </h2>
          <div className="mt-4 space-y-3 font-mono text-xs text-[var(--fg-secondary)]">
            <p className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[var(--accent-bronze)]" />
              {answerCount} {answerCount === 1 ? "answer" : "answers"} contributed in Q&amp;A
            </p>
            <p className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--accent-bronze)]" />
              {communityCount} {communityCount === 1 ? "community" : "communities"} joined
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
