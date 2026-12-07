import React from "react";
import { getSafeServerDb, getViewerSummary } from "@/lib/server-data";
import { QAClient, type QuestionSummary } from "@/components/qa/QAClient";

export const dynamic = "force-dynamic";

export default async function QAPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string }>;
}) {
  const sp = await searchParams;
  const sort: "new" | "unanswered" = sp.sort === "unanswered" ? "unanswered" : "new";

  const [db, viewer] = await Promise.all([getSafeServerDb(), getViewerSummary()]);

  let questions: QuestionSummary[] = [];
  let hasMore = false;
  let communities: Array<{ slug: string; name: string }> = [];

  if (db) {
    const pageSize = 20;
    let q = db
      .from("questions")
      .select(
        "id, title, body, accepted_answer_id, created_at, author_id, answers(count), author:profiles!author_id(username, display_name, avatar_url)"
      )
      .eq("status", "visible")
      .order("created_at", { ascending: false })
      .range(0, pageSize);

    if (sort === "unanswered") {
      q = q.is("accepted_answer_id", null);
    }

    const [qRes, cRes] = await Promise.all([
      q,
      db.from("communities").select("slug, name").order("name").limit(30),
    ]);

    const rows = (qRes.data ?? []) as unknown as Array<{
      id: string;
      title: string;
      body: string | null;
      accepted_answer_id: string | null;
      created_at: string;
      author_id: string;
      answers: Array<{ count: number }>;
      author: { username: string; display_name: string | null; avatar_url: string | null } | null;
    }>;

    hasMore = rows.length > pageSize;
    const trimmed = hasMore ? rows.slice(0, pageSize) : rows;
    questions = trimmed.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      accepted_answer_id: r.accepted_answer_id,
      created_at: r.created_at,
      author_id: r.author_id,
      answerCount: r.answers?.[0]?.count ?? 0,
      author: r.author,
    }));

    communities = (cRes.data ?? []) as Array<{ slug: string; name: string }>;
  }

  return (
    <QAClient
      initialQuestions={questions}
      initialHasMore={hasMore}
      initialSort={sort}
      communities={communities}
      viewerId={viewer?.userId ?? null}
    />
  );
}
