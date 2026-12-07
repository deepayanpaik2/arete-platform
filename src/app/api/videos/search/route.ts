import { route, ok, z, LIMITS } from "@/lib/api";
import { searchTopYouTubeLectures } from "@/lib/youtube";

const querySchema = z.object({
  q: z.string().trim().min(2).max(160),
  max: z.coerce.number().int().min(1).max(8).optional(),
});

export const GET = route(
  { access: "public", query: querySchema, limit: LIMITS.search },
  async ({ query }) => {
    const { videos, configured } = await searchTopYouTubeLectures(query.q, query.max ?? 4);
    return ok(videos, { configured });
  }
);
