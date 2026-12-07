import { z } from "zod";

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export type PageQuery = z.infer<typeof pageQuery>;

/** Inclusive range asking for one extra row, so hasMore needs no COUNT(*) on big tables. */
export function rangeFor({ page, pageSize }: PageQuery) {
  const from = (page - 1) * pageSize;
  return { from, to: from + pageSize };
}
export function finishPage<T>(rows: T[] | null, { page, pageSize }: PageQuery) {
  const all = rows ?? [];
  return { items: all.slice(0, pageSize), meta: { page, pageSize, hasMore: all.length > pageSize } };
}
