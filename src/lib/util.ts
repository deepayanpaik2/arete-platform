export function slugify(s: string) {
  return s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Only same-site relative paths are allowed as post-login redirects (prevents open redirects). */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  try {
    const u = new URL(next, "http://x.invalid");
    if (u.origin !== "http://x.invalid") return fallback;
    return u.pathname + u.search + u.hash;
  } catch { return fallback; }
}

/** Minimal RFC 4180 CSV parser (quotes, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cur = ""; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); cur = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else cur += c;
  }
  row.push(cur);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

/** CSV columns: category_code, category_name, subject, topic, difficulty, summary -> import JSON. */
export function csvToCurriculum(text: string) {
  const [head, ...body] = parseCsv(text);
  if (!head) throw new Error("The CSV is empty.");
  const idx = (n: string) => head.map((h) => h.trim().toLowerCase()).indexOf(n);
  const col = { code: idx("category_code"), cat: idx("category_name"), sub: idx("subject"), top: idx("topic"), dif: idx("difficulty"), sum: idx("summary") };
  if (col.code < 0 || col.cat < 0 || col.sub < 0) throw new Error("CSV needs columns: category_code, category_name, subject (topic, difficulty, summary optional).");
  const cats = new Map<string, { code: string; name: string; subjects: Map<string, { name: string; topics: unknown[] }> }>();
  for (const r of body) {
    const code = r[col.code]?.trim(), name = r[col.cat]?.trim(), sub = r[col.sub]?.trim();
    if (!code || !name || !sub) continue;
    const c = cats.get(code) ?? { code, name, subjects: new Map() }; cats.set(code, c);
    const s = c.subjects.get(sub.toLowerCase()) ?? { name: sub, topics: [] }; c.subjects.set(sub.toLowerCase(), s);
    const title = col.top >= 0 ? r[col.top]?.trim() : "";
    if (title) s.topics.push({ title, difficulty: (col.dif >= 0 && r[col.dif]?.trim()) || undefined, summary: (col.sum >= 0 && r[col.sum]?.trim()) || undefined });
  }
  return { categories: [...cats.values()].map((c) => ({ code: c.code, name: c.name, subjects: [...c.subjects.values()] })) };
}
