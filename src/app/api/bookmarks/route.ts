import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { bookmarkToggleSchema } from '@/lib/validations';

export async function GET() {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const [{ data: lessons }, { data: posts }] = await Promise.all([
    supabase
      .from('lesson_bookmarks')
      .select('*, lessons(id, slug, title, level, reading_time_minutes, topics(slug, name))')
      .eq('user_id', session.userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('post_bookmarks')
      .select('*, posts(id, title, community_id, score, created_at)')
      .eq('user_id', session.userId)
      .order('created_at', { ascending: false }),
  ]);

  return NextResponse.json({
    lessonBookmarks: lessons ?? [],
    postBookmarks: posts ?? [],
  });
}

export async function POST(request: Request) {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const raw = await request.json().catch(() => null);
  const parsed = bookmarkToggleSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid lesson_id' }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const { data: existing } = await supabase
    .from('lesson_bookmarks')
    .select('id')
    .eq('user_id', session.userId)
    .eq('lesson_id', parsed.data.lesson_id)
    .maybeSingle();

  if (existing) {
    await supabase.from('lesson_bookmarks').delete().eq('id', existing.id);
    return NextResponse.json({ bookmarked: false });
  }

  const { error } = await supabase.from('lesson_bookmarks').insert({
    user_id: session.userId,
    lesson_id: parsed.data.lesson_id,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ bookmarked: true });
}
