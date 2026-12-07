import type { SupabaseClient } from "@supabase/supabase-js";

/** Adds `author` ({id, username, display_name, avatar_url}) to rows by looking up public profile cards. */
export async function attachAuthors<T extends Record<string, unknown>>(db: SupabaseClient, rows: T[], key = "author_id") {
  const ids = [...new Set(rows.map((r) => r[key] as string | null).filter((x): x is string => !!x))];
  if (!ids.length) return rows.map((r) => ({ ...r, author: null }));
  const { data, error } = await db.from("profile_cards").select("id, username, display_name, avatar_url").in("id", ids);
  if (error) throw error;
  const byId = new Map((data ?? []).map((p) => [p.id as string, p]));
  return rows.map((r) => ({ ...r, author: byId.get(r[key] as string) ?? null }));
}

/** Adds `myVote` (-1, 0 or 1) for the signed-in user to rows of a votable table. */
export async function withMyVotes<T extends { id: string }>(
  db: SupabaseClient, userId: string | undefined, table: "post_votes" | "comment_votes" | "answer_votes", col: string, rows: T[],
) {
  if (!userId || !rows.length) return rows.map((r) => ({ ...r, myVote: 0 }));
  const { data, error } = await db.from(table).select(`${col}, value`).eq("user_id", userId).in(col, rows.map((r) => r.id));
  if (error) throw error;
  const m = new Map((data ?? []).map((v) => [(v as unknown as Record<string, string>)[col], (v as unknown as { value: number }).value]));
  return rows.map((r) => ({ ...r, myVote: m.get(r.id) ?? 0 }));
}
