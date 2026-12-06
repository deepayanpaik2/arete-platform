import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET() {
  const { errorResponse, session } = await requireApiAuth(['admin', 'editor', 'moderator']);
  if (errorResponse || !session) return errorResponse!;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const [users, lessons, posts, questions, pendingReports, auditLogs] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase.from('lessons').select('*', { count: 'exact', head: true }),
    supabase.from('posts').select('*', { count: 'exact', head: true }).eq('status', 'active'),
    supabase.from('questions').select('*', { count: 'exact', head: true }),
    supabase.from('content_reports').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase
      .from('audit_logs')
      .select('*, profiles(username, display_name)')
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  return NextResponse.json({
    metrics: {
      users: users.count ?? 0,
      lessons: lessons.count ?? 0,
      posts: posts.count ?? 0,
      questions: questions.count ?? 0,
      pendingReports: pendingReports.count ?? 0,
    },
    auditLogs: auditLogs.data ?? [],
  });
}
