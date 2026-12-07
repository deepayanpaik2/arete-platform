import { route, ok, z, importBody, ApiError } from "@/lib/api";
import { csvToCurriculum } from "@/lib/util";

const shape = z.object({ categories: z.array(z.object({
  code: z.string().regex(/^[A-Z]{1,3}$/).optional(), name: z.string().min(1).max(100), description: z.string().max(1000).optional(), position: z.number().int().optional(),
  subjects: z.array(z.object({ name: z.string().min(1).max(100), topics: z.array(z.object({ title: z.string().min(1).max(200), summary: z.string().max(1000).optional(), difficulty: z.enum(["beginner", "intermediate", "advanced"]).optional() })).max(500).optional() })).max(500).optional(),
})).max(200) });

/** Validated CSV/JSON import. dryRun (default) reports what would happen and changes nothing. All-or-nothing in one transaction. */
export const POST = route({ access: "editor", body: importBody, maxBodyBytes: 2_100_000, limit: { name: "import", max: 20, windowSeconds: 3600 } }, async ({ db, user, body }) => {
  let data: unknown;
  try {
    data = body.format === "csv"
      ? csvToCurriculum(String(body.content))
      : typeof body.content === "string" ? JSON.parse(body.content) : body.content;
  } catch (e) { throw new ApiError(400, "bad_import", e instanceof Error ? e.message : "Could not read the import file."); }
  const parsed = shape.parse(data);
  const { data: report, error } = await db.rpc("import_curriculum", { p_data: parsed, p_dry_run: body.dryRun });
  if (error) throw error;
  await db.from("curriculum_import_jobs").insert({ created_by: user!.id, format: body.format, dry_run: body.dryRun, status: body.dryRun ? "validated" : "applied", report });
  return ok(report);
});
