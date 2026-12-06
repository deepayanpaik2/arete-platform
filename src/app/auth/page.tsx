import React, { Suspense } from 'react';
import { AuthClientPanel } from '@/components/auth/AuthClientPanel';
import { isSupabaseConfigured } from '@/lib/env';

export const metadata = {
  title: 'Sign In & Registration',
};

export default function AuthPage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <Suspense fallback={<div className="h-72 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />}>
        <AuthClientPanel isSupabaseConfigured={configured} />
      </Suspense>
    </div>
  );
}
