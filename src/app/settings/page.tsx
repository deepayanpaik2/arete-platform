import React from "react";
import { redirect } from "next/navigation";
import { getSafeServerDb, getViewerSummary } from "@/lib/server-data";
import { SettingsClient, type SettingsInitialData } from "@/components/profile/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [db, viewer] = await Promise.all([getSafeServerDb(), getViewerSummary()]);
  if (!viewer || !db) {
    redirect("/login?next=/settings");
  }

  const [prefRes, setRes] = await Promise.all([
    db.from("user_preferences").select("*").eq("user_id", viewer.userId).maybeSingle(),
    db.from("user_settings").select("*").eq("user_id", viewer.userId).maybeSingle(),
  ]);

  const initial: SettingsInitialData = {
    profile: {
      id: viewer.profile.id,
      username: viewer.profile.username,
      display_name: viewer.profile.display_name,
      bio: viewer.profile.bio,
      avatar_url: viewer.profile.avatar_url,
      visibility: (viewer.profile.visibility as "public" | "members" | "private") ?? "public",
    },
    preferences: (prefRes.data as SettingsInitialData["preferences"]) ?? {},
    settings: (setRes.data as SettingsInitialData["settings"]) ?? {},
  };

  return <SettingsClient initial={initial} />;
}
