"use client";
import { createBrowserClient } from "@supabase/ssr";

/** Browser client (anon key only). Used for Google sign-in and Realtime subscriptions. */
export function createBrowserDb() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}
