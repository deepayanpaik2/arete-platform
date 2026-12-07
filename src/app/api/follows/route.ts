import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { followToggleSchema } from '@/lib/validations';

export async function POST(request: Request) {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const raw = await request.json().catch(() => null);
  const parsed = followToggleSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid follow payload' }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const { target_type, target_id } = parsed.data;

  if (target_type === 'question') {
    const { data: existing } = await supabase
      .from('question_followers')
      .select('id')
      .eq('question_id', target_id)
      .eq('user_id', session.userId)
      .maybeSingle();

    if (existing) {
      await supabase.from('question_followers').delete().eq('id', existing.id);
      return NextResponse.json({ following: false });
    }
    await supabase.from('question_followers').insert({
      question_id: target_id,
      user_id: session.userId,
    });
    return NextResponse.json({ following: true });
  }

  if (target_type === 'community') {
    const { data: existing } = await supabase
      .from('community_members')
      .select('id')
      .eq('community_id', target_id)
      .eq('user_id', session.userId)
      .maybeSingle();

    if (existing) {
      await supabase.from('community_members').delete().eq('id', existing.id);
      return NextResponse.json({ following: false });
    }
    await supabase.from('community_members').insert({
      community_id: target_id,
      user_id: session.userId,
    });
    return NextResponse.json({ following: true });
  }

  // target_type === 'user'
  if (target_id === session.userId) {
    return NextResponse.json({ error: 'Cannot follow yourself' }, { status: 400 });
  }

  const { data: existing } = await supabase
    .from('user_follows')
    .select('id')
    .eq('follower_id', session.userId)
    .eq('following_id', target_id)
    .maybeSingle();

  if (existing) {
    await supabase.from('user_follows').delete().eq('id', existing.id);
    return NextResponse.json({ following: false });
  }
  await supabase.from('user_follows').insert({
    follower_id: session.userId,
    following_id: target_id,
  });
  return NextResponse.json({ following: true });
}
