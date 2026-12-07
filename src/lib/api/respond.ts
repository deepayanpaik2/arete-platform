export const ok = (data: unknown, meta?: unknown, init: ResponseInit = {}) =>
  Response.json(meta === undefined ? { data } : { data, meta }, init);
export const created = (data: unknown) => Response.json({ data }, { status: 201 });
export const noContent = () => new Response(null, { status: 204 });
