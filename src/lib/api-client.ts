export class ClientApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface ApiMeta {
  page?: number;
  pageSize?: number;
  hasMore?: boolean;
  unreadCount?: number;
}

export async function apiFetch<T>(
  url: string,
  init?: RequestInit
): Promise<{ data: T; meta?: ApiMeta }> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, { ...init, headers });
  if (res.status === 204) {
    return { data: null as T };
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const err = json?.error;
    throw new ClientApiError(
      res.status,
      err?.code ?? "request_failed",
      err?.message ?? `Request failed (${res.status})`
    );
  }

  return { data: json.data as T, meta: json.meta as ApiMeta | undefined };
}
