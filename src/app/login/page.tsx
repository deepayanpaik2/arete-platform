import React, { Suspense } from "react";
import { LoginClient } from "@/components/auth/LoginClient";
import { hasSupabaseEnv } from "@/lib/server-data";

export const metadata = {
  title: "Sign In",
};

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <Suspense fallback={<div className="h-72 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />}>
        <LoginClient configured={hasSupabaseEnv()} />
      </Suspense>
    </div>
  );
}
