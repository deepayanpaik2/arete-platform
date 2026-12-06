import { NextResponse } from 'next/server';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createCommentSchema } from '@/lib/validations';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const postId = searchParams.get('postId');
  if (!postId) {
    return NextResponse.json({ error: 'postId query parameter is required' }, { status: 400 });
  }

  const supabase = createSupabasePublicClient();
  if (!supabase) return NextResponse.json({ isLiveDatabase: false, comments: [] });

  const { data, error } = await supabase
    .from('comments')
    .select('*, profiles(id, username, display_name, avatar_url)')
    .eq('post_id', postId)
    .eq('status', 'active')
    .order('created_at', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ isLiveDatabase: true, comments: data ?? [] });
}

export async function POST(request: Request) {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const rl = checkRateLimit(getClientIdentifier(request, session.userId), 30, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

  const raw = await request.json().catch(() => null);
  const parsed = createCommentSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid comment', details: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const { data: comment, error } = await supabase
    .from('comments')
    .insert({
      post_id: parsed.data.post_id,
      parent_id: parsed.data.parent_id ?? null,
      author_id: session.userId,
      body: parsed.data.body.trim(),
    })
    .select('*, profiles(id, username, display_name, avatar_url)')
    .single();

  if (error || !comment) {
    return NextResponse.json({ error: error?.message ?? 'Failed to add comment' }, { status: 400 });
  }

  // Notify post author or parent comment author
  const [{ data: post }, { data: parentComment }] = await Promise.all([
    supabase.from('posts').select('author_id, title').eq('id', parsed.data.post_id).maybeSingle(),
    parsed.data.parent_id
      ? supabase.from('comments').select('author_id').eq('id', parsed.data.parent_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const notifyRecipient = parentComment?.author_id ?? post?.author_id;
  if (notifyRecipient && notifyRecipient !== session.userId) {
    await supabase.from('notifications').insert({
      recipient_id: notifyRecipient,
      actor_id: session.userId,
      type: parsed.data.parent_id ? 'reply' : 'comment',
      title: parsed.data.parent_id
        ? `${session.profile.display_name} replied to your comment`
        : `${session.profile.display_name} commented on "${post?.title ?? 'your post'}"`,
      body: parsed.data.body.slice(0, 140),
      link_url: `/community/post/${parsed.data.post_id}`,
    });
  }

  return NextResponse.json({ comment }, { status: 201 });
}
