import React from "react";
import { redirect } from "next/navigation";
import { getSafeServerDb, getViewerSummary, hasSupabaseEnv } from "@/lib/server-data";
import {
  NotificationsClient,
  type NotificationRow,
} from "@/components/notifications/NotificationsClient";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const [db, viewer] = await Promise.all([getSafeServerDb(), getViewerSummary()]);
  if (!viewer || !db) {
    redirect("/login?next=/notifications");
  }

  const pageSize = 20;
  const [listRes, unreadRes] = await Promise.all([
    db
      .from("notifications")
      .select("id, type, entity_type, entity_id, data, read_at, created_at")
      .eq("user_id", viewer.userId)
      .order("created_at", { ascending: false })
      .range(0, pageSize),
    db
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", viewer.userId)
      .is("read_at", null),
  ]);

  const rows = (listRes.data ?? []) as NotificationRow[];
  const hasMore = rows.length > pageSize;
  const trimmed = hasMore ? rows.slice(0, pageSize) : rows;

  return (
    <NotificationsClient
      initialItems={trimmed}
      initialUnreadCount={unreadRes.count ?? 0}
      initialHasMore={hasMore}
      viewerId={viewer.userId}
      hasSupabaseEnv={hasSupabaseEnv()}
    />
  );
}
