import React, { Suspense } from 'react';
import Link from 'next/link';
import { Shield } from 'lucide-react';
import { getSessionContext } from '@/lib/auth';
import { getKnowledgeCatalog } from '@/lib/queries/knowledge';
import { AdminStudio } from '@/components/admin/AdminStudio';

export const metadata = {
  title: 'Admin & Editorial Studio',
};

async function AdminGate() {
  const [session, catalog] = await Promise.all([
    getSessionContext(),
    getKnowledgeCatalog(),
  ]);

  const role = session?.profile.primary_role;
  const authorized = role === 'admin' || role === 'editor' || role === 'moderator';

  if (!session || !authorized) {
    return (
      <div className="arete-card rounded-2xl p-8 text-center">
        <Shield className="mx-auto h-8 w-8 text-[var(--accent-crimson)]" />
        <h1 className="font-display mt-3 text-3xl text-[var(--fg-primary)]">
          Server-Verified Access Required
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--fg-secondary)]">
          The ARETE Administration & Editorial Studio requires an authorized{' '}
          <code className="font-mono">admin</code>, <code className="font-mono">editor</code>, or{' '}
          <code className="font-mono">moderator</code> role verified on the server and enforced by
          PostgreSQL RLS.
        </p>
        <Link
          href="/auth?next=/admin"
          className="mt-6 inline-block rounded-xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-semibold text-[var(--accent-primary-fg)]"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return <AdminStudio role={role} categories={catalog.categories} />;
}

export default function AdminPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8 border-b border-[var(--border-subtle)] pb-5">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
          Editorial & Governance Console
        </p>
        <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)]">
          ARETE Admin Studio
        </h1>
      </div>

      <Suspense fallback={<div className="h-96 rounded-2xl bg-[var(--bg-muted)] animate-pulse" />}>
        <AdminGate />
      </Suspense>
    </div>
  );
}
