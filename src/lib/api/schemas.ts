import { z } from "zod";

export const uuid = z.string().uuid();
export const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(120);
export const difficulty = z.enum(["beginner", "intermediate", "advanced"]);
export const contentStatus = z.enum(["draft", "under_review", "published", "archived"]);
export const idParam = z.object({ id: uuid });
export const emptyObj = z.object({}).strict();
const url = z.string().url().max(2000).refine((u) => /^https?:\/\//i.test(u), "must be http(s)");
const text = (max: number) => z.string().trim().min(1).max(max);

// Profile
export const profilePatch = z.object({
  username: z.string().regex(/^[a-z0-9_]{3,30}$/, "3-30 lowercase letters, numbers or underscores").optional(),
  display_name: z.string().trim().max(60).nullable().optional(),
  bio: z.string().trim().max(500).nullable().optional(),
  avatar_url: url.nullable().optional(),
  visibility: z.enum(["public", "members", "private"]).optional(),
}).strict().refine((o) => Object.keys(o).length > 0, "nothing to update");

// Learning
export const progressPut = z.object({
  lessonId: uuid, status: z.enum(["in_progress", "completed"]).default("in_progress"),
  progressPct: z.number().int().min(0).max(100).default(0),
});
export const bookmarkBody = z.object({ lessonId: uuid, note: z.string().max(500).optional() });
export const goalBody = z.object({
  title: text(120), targetType: z.enum(["lessons", "minutes", "days"]).default("lessons"),
  targetCount: z.number().int().min(1).max(10000).default(1), dueOn: z.string().date().optional(),
});
export const goalPatch = z.object({
  title: text(120).optional(), targetCount: z.number().int().min(1).max(10000).optional(),
  dueOn: z.string().date().nullable().optional(), completed: z.boolean().optional(),
}).strict();
export const quizAttempt = z.object({
  answers: z.array(z.object({ question_id: uuid, option_id: uuid })).max(100),
});

// Community
export const postCreate = z.object({
  communitySlug: slug, kind: z.enum(["text", "link"]).default("text"),
  title: z.string().trim().min(3).max(300), body: z.string().max(20000).optional(), url: url.optional(),
}).refine((p) => p.kind !== "link" || !!p.url, { message: "link posts need a url", path: ["url"] });
export const postPatch = z.object({ title: z.string().trim().min(3).max(300).optional(), body: z.string().max(20000).optional(), url: url.optional() }).strict();
export const commentCreate = z.object({ body: z.string().trim().min(1).max(10000), parentId: uuid.optional(), id: uuid.optional() });
export const commentPatch = z.object({ body: z.string().trim().min(1).max(10000) }).strict();
export const voteBody = z.object({ target: z.enum(["post", "comment", "answer"]), id: uuid, value: z.union([z.literal(-1), z.literal(0), z.literal(1)]) });
export const reportBody = z.object({
  target: z.enum(["post", "comment", "question", "answer", "article", "lesson", "user"]), id: uuid,
  reason: z.string().trim().min(3).max(200), details: z.string().max(2000).optional(),
});
export const questionCreate = z.object({ title: z.string().trim().min(5).max(300), body: z.string().max(20000).optional(), communitySlug: slug.optional() });
export const answerCreate = z.object({ body: z.string().trim().min(1).max(20000) });
export const followBody = z.object({ userId: uuid });
export const notificationsPatch = z.object({ ids: z.array(uuid).max(100).optional(), all: z.boolean().optional() })
  .refine((o) => o.all || (o.ids && o.ids.length), "provide ids or all");

// Search / events
export const searchQuery = z.object({
  q: z.string().trim().min(1).max(100),
  types: z.string().optional().transform((s) => s?.split(",").filter(Boolean)),
  page: z.coerce.number().int().min(1).max(200).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export const eventBody = z.object({ event: z.string().regex(/^[a-z0-9_.:-]{1,80}$/), props: z.record(z.string(), z.unknown()).default({}) })
  .refine((e) => JSON.stringify(e.props).length < 2000, "props too large");

// Admin content (strict: unknown keys rejected, so fields like author_id or score can't be injected)
const lessonCore = {
  topic_id: uuid, title: text(200), slug: slug.optional(), summary: z.string().max(1000).nullable().optional(),
  difficulty: difficulty.optional(), body: z.record(z.string(), z.unknown()).optional(), search_text: z.string().max(200000).nullable().optional(),
  status: contentStatus.optional(), review_status: z.enum(["unreviewed", "in_review", "verified"]).optional(),
  ai_assisted: z.boolean().optional(), reading_minutes: z.number().int().min(1).max(240).nullable().optional(),
  jurisdiction: z.string().max(100).nullable().optional(), is_time_sensitive: z.boolean().optional(),
  original_published_on: z.string().date().nullable().optional(), last_verified_on: z.string().date().nullable().optional(),
};
export const ENTITIES = {
  category: { table: "categories", create: z.object({ code: z.string().regex(/^[A-Z]{1,3}$/), name: text(100), slug: slug.optional(), description: z.string().max(1000).nullable().optional(), icon: z.string().max(50).nullable().optional(), position: z.number().int().optional(), is_visible: z.boolean().optional() }).strict(), parent: [] as string[] },
  subject: { table: "subjects", create: z.object({ category_id: uuid, name: text(100), slug: slug.optional(), description: z.string().max(1000).nullable().optional(), position: z.number().int().optional(), is_visible: z.boolean().optional() }).strict(), parent: ["category_id"] },
  topic: { table: "topics", create: z.object({ subject_id: uuid, title: text(200), slug: slug.optional(), summary: z.string().max(1000).nullable().optional(), difficulty: difficulty.optional(), position: z.number().int().optional(), status: contentStatus.optional() }).strict(), parent: ["subject_id"] },
  lesson: { table: "lessons", create: z.object(lessonCore).strict(), parent: ["topic_id"] },
  article: { table: "articles", create: z.object({ title: text(200), slug: slug.optional(), summary: z.string().max(1000).nullable().optional(), body: z.record(z.string(), z.unknown()).optional(), search_text: z.string().max(200000).nullable().optional(), topic_id: uuid.nullable().optional(), status: contentStatus.optional(), review_status: z.enum(["unreviewed", "in_review", "verified"]).optional(), last_verified_on: z.string().date().nullable().optional() }).strict(), parent: [] },
  learning_path: { table: "learning_paths", create: z.object({ title: text(200), slug: slug.optional(), description: z.string().max(2000).nullable().optional(), difficulty: difficulty.optional(), status: contentStatus.optional() }).strict(), parent: [] },
  current_affairs: { table: "current_affairs_items", create: z.object({ title: text(300), summary: text(2000), body: z.string().max(50000).nullable().optional(), jurisdiction: z.string().max(100).optional(), published_on: z.string().date(), last_verified_on: z.string().date().nullable().optional(), temporal_status: z.enum(["current", "historical"]).optional(), sources: z.array(z.object({ title: z.string().max(300), url })).max(20).optional(), status: contentStatus.optional() }).strict(), parent: [] },
  community: { table: "communities", create: z.object({ name: text(100), slug: slug.optional(), description: z.string().max(1000).nullable().optional(), is_official: z.boolean().optional() }).strict(), parent: [] },
  announcement: { table: "announcements", create: z.object({ title: text(200), body: text(5000), community_id: uuid.nullable().optional(), published_at: z.string().datetime().nullable().optional() }).strict(), parent: ["community_id"] },
  lesson_reference: { table: "lesson_references", create: z.object({ lesson_id: uuid, citation: text(1000), url: url.nullable().optional(), source_type: z.enum(["official", "academic", "primary", "reputable", "other"]).optional(), accessed_on: z.string().date().nullable().optional(), position: z.number().int().optional() }).strict(), parent: ["lesson_id"] },
  lesson_resource: { table: "lesson_resources", create: z.object({ lesson_id: uuid, kind: z.enum(["further_reading", "video", "book", "image", "tool", "other"]), title: text(300), url: url.nullable().optional(), creator: z.string().max(200).nullable().optional(), position: z.number().int().optional() }).strict(), parent: ["lesson_id"] },
  topic_media: { table: "topic_media", create: z.object({ topic_id: uuid, kind: z.enum(["video", "channel", "movie", "documentary", "book", "podcast", "other"]), title: text(300), url: url.nullable().optional(), creator: z.string().max(200).nullable().optional(), note: z.string().max(1000).nullable().optional(), position: z.number().int().optional() }).strict(), parent: ["topic_id"] },
  quiz: { table: "quizzes", create: z.object({ lesson_id: uuid, title: text(200), pass_mark: z.number().int().min(0).max(100).optional(), status: contentStatus.optional() }).strict(), parent: ["lesson_id"] },
  featured: { table: "featured_content", create: z.object({ target_type: z.enum(["category", "subject", "topic", "lesson", "article", "path", "community", "question"]), target_id: uuid, slot: z.string().max(50).optional(), position: z.number().int().optional(), starts_at: z.string().datetime().nullable().optional(), ends_at: z.string().datetime().nullable().optional() }).strict(), parent: ["target_id"] },
} as const;
export type EntityName = keyof typeof ENTITIES;
export const entityName = z.enum(Object.keys(ENTITIES) as [EntityName, ...EntityName[]]);

export const contentCreate = z.object({ entity: entityName, data: z.record(z.string(), z.unknown()) });
export const contentListQuery = z.object({ entity: entityName, page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(20), status: contentStatus.optional() });
export const contentParams = z.object({ entity: entityName, id: uuid });
export const roleBody = z.object({ userId: uuid, role: z.enum(["admin", "editor"]), action: z.enum(["grant", "revoke"]) });
export const moderateBody = z.object({ type: z.enum(["post", "comment", "question", "answer"]), id: uuid, state: z.enum(["visible", "removed"]), reason: z.string().trim().min(3).max(500) });
export const reportHandle = z.object({ kind: z.enum(["post", "content"]), id: uuid, status: z.enum(["reviewing", "actioned", "dismissed"]) });
export const importBody = z.object({ format: z.enum(["json", "csv"]), dryRun: z.boolean().default(true), content: z.union([z.string().max(2_000_000), z.record(z.string(), z.unknown())]) });
export const quizCreate = z.object({
  lessonId: uuid, title: text(200), passMark: z.number().int().min(0).max(100).default(70),
  questions: z.array(z.object({
    prompt: text(1000), explanation: z.string().max(2000).optional(),
    options: z.array(z.object({ text: text(500), correct: z.boolean() })).min(2).max(6)
      .refine((o) => o.filter((x) => x.correct).length === 1, "exactly one option must be correct"),
  })).min(1).max(50),
});
