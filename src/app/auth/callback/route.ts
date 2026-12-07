import { NextResponse, type NextRequest } from "next/server";
import { createDb } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/util";

/** OAuth return URL: https://<domain>/auth/callback  (register this in Supabase and Google). */
export async function GET(req: NextRequest) {
  const base = new URL(publicEnv().NEXT_PUBLIC_APP_URL).origin;
  const code = req.nextUrl.searchParams.get("code");
  const next = safeNextPath(req.nextUrl.searchParams.get("next"));
  if (code && !req.nextUrl.searchParams.get("error")) {
    const db = await createDb();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, base));
  }
  return NextResponse.redirect(new URL("/login?error=auth", base));
}
