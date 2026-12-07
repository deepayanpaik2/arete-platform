import { route, ok, created, contentCreate, contentListQuery, finishPage, rangeFor, audit, ENTITIES } from "@/lib/api";
import { parseCreate, LIST_COLUMNS } from "@/lib/api/entities";

// access "editor": checked on the server via is_editor(), then enforced again by RLS on every statement.
export const GET = route({ access: "editor", query: contentListQuery }, async ({ db, query }) => {
  const { from, to } = rangeFor(query);
  let q = db.from(ENTITIES[query.entity].table).select(LIST_COLUMNS[query.entity] ?? "*");
  if (query.status && ["lesson", "article", "topic", "learning_path", "current_affairs", "quiz"].includes(query.entity)) q = q.eq("status", query.status);
  const { data, error } = await q.order("created_at", { ascending: false }).range(from, to);
  if (error) throw error;
  const { items, meta } = finishPage(data as unknown[], query);
  return ok(items, meta);
});

export const POST = route({ access: "editor", body: contentCreate }, async ({ db, user, body }) => {
  const { table, row } = parseCreate(body.entity, body.data, user!.id);
  const { data, error } = await db.from(table).insert(row).select().single();
  if (error) throw error;
  await audit(user!.id, `${body.entity}.create`, table, (data as { id?: string }).id ?? null);
  return created(data);
});
