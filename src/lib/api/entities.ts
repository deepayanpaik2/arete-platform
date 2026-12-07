import { z } from "zod";
import { ENTITIES, type EntityName } from "./schemas";
import { slugify } from "@/lib/util";

type Obj = z.ZodObject<z.ZodRawShape>;
/** Column that records who created a row, per entity (set by the server, never taken from the client). */
export const CREATOR: Partial<Record<EntityName, string>> = {
  lesson: "author_id", article: "author_id", learning_path: "created_by", announcement: "created_by",
  community: "created_by", topic_media: "added_by", featured: "created_by",
};
export const LIST_COLUMNS: Partial<Record<EntityName, string>> = {
  lesson: "id, topic_id, slug, title, status, review_status, ai_assisted, version, updated_at",
  article: "id, slug, title, status, review_status, version, updated_at",
};

export function parseCreate(entity: EntityName, data: unknown, userId: string) {
  const def = ENTITIES[entity];
  const parsed = (def.create as unknown as Obj).parse(data) as Record<string, unknown>;
  if ("slug" in (def.create as unknown as Obj).shape && !parsed.slug) {
    const s = slugify(String(parsed.name ?? parsed.title ?? ""));
    if (!s) throw new z.ZodError([{ code: "custom", path: ["slug"], message: "could not derive a slug", input: data }]);
    parsed.slug = s;
  }
  const c = CREATOR[entity]; if (c) parsed[c] = userId;
  return { table: def.table, row: parsed };
}

export function parsePatch(entity: EntityName, data: unknown, userId: string) {
  const def = ENTITIES[entity];
  const mask = Object.fromEntries(def.parent.map((k) => [k, true])) as Record<string, true>;
  const schema = (def.create as unknown as Obj).omit(mask).partial().strict();
  const parsed = schema.parse(data) as Record<string, unknown>;
  if (!Object.keys(parsed).length) throw new z.ZodError([{ code: "custom", path: [], message: "nothing to update", input: data }]);
  if (entity === "lesson" || entity === "article") parsed.editor_id = userId;
  return { table: def.table, patch: parsed };
}
