"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { UserCheck, UserPlus } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

export function ProfileFollowButton({
  targetUserId,
  initialFollowing,
  viewerSignedIn,
  username,
}: {
  targetUserId: string;
  initialFollowing: boolean;
  viewerSignedIn: boolean;
  username: string;
}) {
  const router = useRouter();
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!viewerSignedIn) {
      router.push(`/login?next=${encodeURIComponent(`/profile/${username}`)}`);
      return;
    }
    const next = !following;
    setBusy(true);
    setFollowing(next);
    try {
      if (next) {
        await apiFetch("/api/follows", {
          method: "PUT",
          body: JSON.stringify({ userId: targetUserId }),
        });
      } else {
        await apiFetch(`/api/follows?userId=${encodeURIComponent(targetUserId)}`, {
          method: "DELETE",
        });
      }
    } catch {
      setFollowing(!next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={toggle}
      className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
        following
          ? "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
          : "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:opacity-90"
      }`}
    >
      {following ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
      {following ? "Following" : "Follow Member"}
    </button>
  );
}
