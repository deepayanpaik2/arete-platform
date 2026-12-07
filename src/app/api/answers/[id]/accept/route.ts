import { route, ok, idParam } from "@/lib/api";
export const POST = route({ access: "user", params: idParam }, async ({ db, params }) => {
  const { error } = await db.rpc("accept_answer", { p_answer: params.id }); // only the question's author may accept
  if (error) throw error;
  return ok({ accepted: true });
});
