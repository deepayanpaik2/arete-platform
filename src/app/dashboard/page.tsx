import React from "react";
import { redirect } from "next/navigation";
import { getSafeServerDb, getViewerSummary } from "@/lib/server-data";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Learning Dashboard",
};

export default async function DashboardPage() {
  const viewer = await getViewerSummary();
  if (!viewer) {
    redirect("/login?next=/dashboard");
  }

  const db = await getSafeServerDb();
  const pathsRes = db
    ? await db
        .from("learning_paths")
        .select("id, slug, title, difficulty")
        .eq("status", "published")
        .order("title")
        .limit(6)
    : { data: [] };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8 border-b border-[var(--border-subtle)] pb-5">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
          Personal Mastery Tracker • @{viewer.profile.username}
        </p>
        <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)]">
          Learning Dashboard
        </h1>
      </div>

      <DashboardClient userId={viewer.userId} learningPaths={pathsRes.data ?? []} />
    </div>
  );
}
