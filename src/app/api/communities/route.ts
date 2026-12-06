import { NextResponse } from 'next/server';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { INITIAL_COMMUNITIES } from '@/data/curriculum-taxonomy';
import { z } from 'zod';

const toggleCommunitySchema = z.object({
  community_id: z.string().uuid(),
});

export async function GET() {
  const supabase = createSupabasePublicClient();
  if (supabase) {
    const { data } = await supabase
      .from('communities')
      .select('*')
      .order('member_count', { ascending: false });

    if (data && data.length > 0) {
      return NextResponse.json({ isLiveDatabase: true, communities: data });
    }
  }

  return NextResponse.json({
    isLiveDatabase: false,
    communities: INITIAL_COMMUNITIES.map((c) => ({
      id: c.slug,
      ...c,
      member_count: 0,
    })),
  });
}

export async function POST(request: Request) {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const raw = await request.json().catch(() => null);
  const parsed = toggleCommunitySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid community_id' }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const { data: existing } = await supabase
    .from('community_members')
    .select('id')
    .eq('community_id', parsed.data.community_id)
    .eq('user_id', session.userId)
    .maybeSingle();

  if (existing) {
    await supabase.from('community_members').delete().eq('id', existing.id);
    return NextResponse.json({ joined: false });
  }

  const { error } = await supabase.from('community_members').insert({
    community_id: parsed.data.community_id,
    user_id: session.userId,
    role: 'member',
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ joined: true });
}
