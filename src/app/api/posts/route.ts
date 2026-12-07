import { NextResponse } from 'next/server';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createPostSchema } from '@/lib/validations';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const communitySlug = searchParams.get('community');
  const sort = searchParams.get('sort') ?? 'newest';
  const q = (searchParams.get('q') ?? '').trim();
  const page = Math.max(1, Number(searchParams.get('page') ?? 1));
  const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit') ?? 20)));
  const start = (page - 1) * limit;

  const supabase = createSupabasePublicClient();
  if (!supabase) {
    return NextResponse.json({ isLiveDatabase: false, posts: [], total: 0 });
  }

  let query = supabase
    .from('posts')
    .select(
      '*, communities!inner(id, slug, name, banner_color), profiles(id, username, display_name, avatar_url)',
      { count: 'exact' }
    )
    .eq('status', 'active');

  if (communitySlug) {
    query = query.eq('communities.slug', communitySlug);
  }
  if (q) {
    query = query.or(`title.ilike.%${q}%,body.ilike.%${q}%`);
  }

  if (sort === 'popular') {
    query = query.order('score', { ascending: false }).order('created_at', { ascending: false });
  } else if (sort === 'relevant') {
    query = query.order('comments_count', { ascending: false }).order('score', { ascending: false });
  } else {
    query = query.order('is_pinned', { ascending: false }).order('created_at', { ascending: false });
  }

  const { data, count, error } = await query.range(start, start + limit - 1);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    isLiveDatabase: true,
    total: count ?? 0,
    page,
    limit,
    posts: data ?? [],
  });
}

export async function POST(request: Request) {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const rl = checkRateLimit(getClientIdentifier(request, session.userId), 15, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: 'Posting rate limit exceeded' }, { status: 429 });

  const raw = await request.json().catch(() => null);
  const parsed = createPostSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid post data', details: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const { data, error } = await supabase
    .from('posts')
    .insert({
      community_id: parsed.data.community_id,
      author_id: session.userId,
      title: parsed.data.title.trim(),
      post_type: parsed.data.post_type,
      body: parsed.data.body?.trim() ?? '',
      link_url: parsed.data.link_url || null,
    })
    .select('*, communities(id, slug, name), profiles(id, username, display_name, avatar_url)')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ post: data }, { status: 201 });
}
