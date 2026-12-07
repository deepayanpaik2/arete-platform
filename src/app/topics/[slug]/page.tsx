import React from "react";
import { notFound } from "next/navigation";
import { getSafeServerDb } from "@/lib/server-data";
import { searchTopYouTubeLectures } from "@/lib/youtube";
import {
  TopicLessonView,
  type LessonFull,
  type TopicData,
} from "@/components/lesson/TopicLessonView";

export const dynamic = "force-dynamic";

export default async function TopicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = await getSafeServerDb();
  if (!db) notFound();

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);
  const { data: topic } = await db
    .from("topics")
    .select(
      "id, slug, title, summary, difficulty, subject:subjects(id, slug, name, category:categories(id, code, slug, name))"
    )
    .eq(isUuid ? "id" : "slug", slug)
    .maybeSingle();

  if (!topic) notFound();

  const subjectName = (topic.subject as unknown as { name?: string } | null)?.name ?? "";

  const [lessonsRes, mediaRes, relatedRes, ytRes] = await Promise.all([
    db
      .from("lessons")
      .select(
        `id, slug, title, summary, difficulty, body, reading_minutes, jurisdiction, is_time_sensitive,
         original_published_on, last_verified_on, review_status, ai_assisted, version, published_at,
         references:lesson_references(id, citation, url, source_type, accessed_on, position),
         resources:lesson_resources(id, kind, title, url, creator, position),
         quizzes(id, title, pass_mark, status, questions:quiz_questions(id, prompt, position, options:quiz_options(id, option_text, position)))`
      )
      .eq("topic_id", topic.id)
      .order("difficulty"),
    db
      .from("topic_media")
      .select("id, kind, title, url, creator, note")
      .eq("topic_id", topic.id)
      .order("position"),
    db
      .from("related_topics")
      .select("topic:topics!related_topics_related_topic_id_fkey(id, slug, title)")
      .eq("topic_id", topic.id),
    searchTopYouTubeLectures(`${topic.title} ${subjectName} lecture explained`, 4),
  ]);

  const lessons = ((lessonsRes.data ?? []) as unknown as LessonFull[]).map((l) => ({
    ...l,
    references: [...(l.references ?? [])],
    resources: [...(l.resources ?? [])],
    quizzes: (l.quizzes ?? []).map((q) => ({
      ...q,
      questions: [...(q.questions ?? [])]
        .sort((a, b) => a.position - b.position)
        .map((qq) => ({
          ...qq,
          options: [...(qq.options ?? [])].sort((a, b) => a.position - b.position),
        })),
    })),
  }));

  const related = (relatedRes.data ?? [])
    .map((r) => r.topic as unknown as { id: string; slug: string; title: string } | null)
    .filter((x): x is { id: string; slug: string; title: string } => Boolean(x));

  const {
    data: { user },
  } = await db.auth.getUser();

  let initialBookmarked = false;
  let initialProgressStatus: string | null = null;

  if (user && lessons[0]) {
    const [bm, prog] = await Promise.all([
      db
        .from("lesson_bookmarks")
        .select("lesson_id")
        .eq("user_id", user.id)
        .eq("lesson_id", lessons[0].id)
        .maybeSingle(),
      db
        .from("user_learning_progress")
        .select("status")
        .eq("user_id", user.id)
        .eq("lesson_id", lessons[0].id)
        .maybeSingle(),
    ]);
    initialBookmarked = Boolean(bm.data);
    initialProgressStatus = prog.data?.status ?? null;
  }

  return (
    <TopicLessonView
      topic={topic as unknown as TopicData}
      lessons={lessons}
      media={mediaRes.data ?? []}
      related={related}
      initialBookmarked={initialBookmarked}
      initialProgressStatus={initialProgressStatus}
      youtubeLectures={ytRes.videos}
    />
  );
}
