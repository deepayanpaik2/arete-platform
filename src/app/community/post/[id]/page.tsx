import React, { Suspense } from 'react';
import PostThreadClient from '@/components/community/PostThreadClient';

export default function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-4xl p-6 h-96 animate-pulse" />}>
      <PostThreadLoader params={params} />
    </Suspense>
  );
}

async function PostThreadLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PostThreadClient postId={id} />;
}
