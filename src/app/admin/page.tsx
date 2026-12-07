import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSafeServerDb, getViewerSummary } from "@/lib/server-data";
import { AdminStudioClient } from "@/components/admin/AdminStudioClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const [db, viewer] = await Promise.all([getSafeServerDb(), getViewerSummary()]);

  if (!viewer || !db) {
    redirect("/login?next=/admin");
  }

  const isPrivileged = viewer.roles.includes("admin") || viewer.roles.includes("editor");
  if (!isPrivileged) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
        <ShieldAlert className="mx-auto h-10 w-10 text-[var(--accent-crimson)]" />
        <h1 className="font-display mt-4 text-3xl text-[var(--fg-primary)]">
          Editorial Access Required
        </h1>
        <p className="mt-2 text-sm text-[var(--fg-secondary)]">
          This workspace is restricted to verified ARETE editors and administrators. Your account (@
          {viewer.profile.username}) currently holds standard member permissions.
        </p>
        <div className="mt-6">
          <Link
            href="/dashboard"
            className="inline-block rounded-lg bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const [topicsRes, lessonsRes] = await Promise.all([
    db.from("topics").select("id, title, slug").order("title").limit(500),
    db.from("lessons").select("id, title, slug, status").order("updated_at", { ascending: false }).limit(200),
  ]);

  return (
    <AdminStudioClient
      roles={viewer.roles}
      topics={(topicsRes.data ?? []) as Array<{ id: string; title: string; slug: string }>}
      lessons={(lessonsRes.data ?? []) as Array<{ id: string; title: string; slug: string; status: string }>}
    />
  );
}
