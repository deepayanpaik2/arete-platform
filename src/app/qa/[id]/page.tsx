import React from "react";
import { notFound } from "next/navigation";
import { getSafeServerDb, getViewerSummary, hasSupabaseEnv } from "@/lib/server-data";
import {
  QuestionDetailClient,
  type AnswerItem,
  type QuestionDetailData,
} from "@/components/qa/QuestionDetailClient";

export const dynamic = "force-dynamic";

export default async function QuestionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [db, viewer] = await Promise.all([getSafeServerDb(), getViewerSummary()]);

  if (!db) notFound();

  const { data: qRow } = await db
    .from("questions")
    .select(
      "id, title, body, accepted_answer_id, created_at, author_id, author:profiles!author_id(username, display_name, avatar_url)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!qRow) notFound();

  const { data: aRows } = await db
    .from("answers")
    .select(
      "id, body, score, status, created_at, author_id, author:profiles!author_id(username, display_name, avatar_url)"
    )
    .eq("question_id", id)
    .eq("status", "visible")
    .order("score", { ascending: false });

  const rawAnswers = (aRows ?? []) as unknown as Array<Omit<AnswerItem, "myVote">>;
  let voteMap = new Map<string, -1 | 1>();
  let following = false;

  if (viewer) {
    const [folRes, voteRes] = await Promise.all([
      db
        .from("question_followers")
        .select("question_id")
        .eq("question_id", id)
        .eq("user_id", viewer.userId)
        .maybeSingle(),
      rawAnswers.length > 0
        ? db
            .from("answer_votes")
            .select("answer_id, value")
            .eq("user_id", viewer.userId)
            .in(
              "answer_id",
              rawAnswers.map((a) => a.id)
            )
        : Promise.resolve({ data: [] as Array<{ answer_id: string; value: number }> }),
    ]);
    following = Boolean(folRes.data);
    voteMap = new Map((voteRes.data ?? []).map((v) => [v.answer_id, v.value as -1 | 1]));
  }

  const answers: AnswerItem[] = rawAnswers.map((a) => ({
    ...a,
    myVote: voteMap.get(a.id) ?? 0,
  }));

  return (
    <QuestionDetailClient
      initialQuestion={qRow as unknown as QuestionDetailData}
      initialAnswers={answers}
      initialFollowing={following}
      viewerId={viewer?.userId ?? null}
      hasSupabaseEnv={hasSupabaseEnv()}
    />
  );
}
