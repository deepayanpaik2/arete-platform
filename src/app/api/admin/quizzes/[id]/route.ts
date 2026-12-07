import { route, ok, idParam } from "@/lib/api";
export const GET = route({ access: "editor", params: idParam }, async ({ db, params }) => {
  const { data, error } = await db.rpc("get_quiz_for_editing", { p_quiz: params.id });
  if (error) throw error;
  return ok(data);
});
