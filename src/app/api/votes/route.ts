import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { voteSchema } from '@/lib/validations';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

export async function POST(request: Request) {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const rl = checkRateLimit(getClientIdentifier(request, session.userId), 90, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

  const raw = await request.json().catch(() => null);
  const parsed = voteSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid vote payload' }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const { target_type, target_id, vote_value } = parsed.data;
  const tableMap = {
    post: { table: 'post_votes', col: 'post_id' },
    comment: { table: 'comment_votes', col: 'comment_id' },
    answer: { table: 'answer_votes', col: 'answer_id' },
  } as const;

  const target = tableMap[target_type];

  if (vote_value === 0) {
    await supabase
      .from(target.table)
      .delete()
      .eq(target.col, target_id)
      .eq('user_id', session.userId);
    return NextResponse.json({ ok: true, vote_value: 0 });
  }

  const { error } = await supabase.from(target.table).upsert(
    {
      [target.col]: target_id,
      user_id: session.userId,
      vote_value,
    },
    { onConflict: `${target.col},user_id` }
  );

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, vote_value });
}
