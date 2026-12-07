import { route, ok, noContent, contentParams, z, audit, ENTITIES, ApiError } from "@/lib/api";
import { parsePatch } from "@/lib/api/entities";

export const PATCH = route({ access: "editor", params: contentParams, body: z.record(z.string(), z.unknown()) }, async ({ db, user, params, body }) => {
  const { table, patch } = parsePatch(params.entity, body, user!.id);
  const { data, error } = await db.from(table).update(patch).eq("id", params.id).select().maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(404, "not_found", "Not found, or you can't change it.");
  await audit(user!.id, `${params.entity}.update`, table, params.id, { fields: Object.keys(patch) });
  return ok(data);
});

export const DELETE = route({ access: "editor", params: contentParams }, async ({ db, user, params }) => {
  const table = ENTITIES[params.entity].table;
  const { data, error } = await db.from(table).delete().eq("id", params.id).select("id");
  if (error) throw error;
  if (!data?.length) throw new ApiError(404, "not_found", "Not found, or only administrators can delete this.");
  await audit(user!.id, `${params.entity}.delete`, table, params.id);
  return noContent();
});
