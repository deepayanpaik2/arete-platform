import "server-only";
import { createDb } from "@/lib/supabase/server";

export function hasSupabaseEnv(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const app = process.env.NEXT_PUBLIC_APP_URL;
  return Boolean(
    url &&
      anon &&
      app &&
      url.startsWith("https://") &&
      !url.includes("YOUR-PROJECT-REF") &&
      !anon.includes("your-anon-public-key")
  );
}

export async function getSafeServerDb() {
  if (!hasSupabaseEnv()) return null;
  try {
    return await createDb();
  } catch {
    return null;
  }
}

export async function getViewerSummary() {
  const db = await getSafeServerDb();
  if (!db) return null;

  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;

  const [profileRes, rolesRes] = await Promise.all([
    db.from("profiles").select("id, username, display_name, avatar_url, bio, visibility").eq("id", user.id).maybeSingle(),
    db.from("user_roles").select("role").eq("user_id", user.id),
  ]);

  if (!profileRes.data) return null;

  return {
    userId: user.id,
    email: user.email,
    profile: profileRes.data,
    roles: (rolesRes.data ?? []).map((r) => r.role as string),
  };
}
