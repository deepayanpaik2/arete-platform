import { redirect, notFound } from "next/navigation";
import { getSafeServerDb } from "@/lib/server-data";

export const dynamic = "force-dynamic";

export default async function LearnLessonRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = await getSafeServerDb();
  if (!db) notFound();

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const query = isUuid
    ? db.from("lessons").select("topic:topics(slug)").eq("id", id).maybeSingle()
    : db.from("lessons").select("topic:topics(slug)").eq("slug", id).maybeSingle();

  const { data } = await query;
  const topicSlug = (data?.topic as unknown as { slug?: string } | null)?.slug;
  if (!topicSlug) notFound();

  redirect(`/topics/${topicSlug}`);
}
