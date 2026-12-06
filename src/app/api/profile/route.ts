import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { profileUpdateSchema } from '@/lib/validations';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

export async function GET() {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
  }

  const [{ data: preferences }, { data: settings }, { data: interests }] = await Promise.all([
    supabase.from('user_preferences').select('*').eq('user_id', session.userId).maybeSingle(),
    supabase.from('user_settings').select('*').eq('user_id', session.userId).maybeSingle(),
    supabase
      .from('user_interests')
      .select('category_id, categories(id, slug, name)')
      .eq('user_id', session.userId),
  ]);

  return NextResponse.json({
    profile: session.profile,
    email: session.email,
    preferences,
    settings,
    interests: interests ?? [],
  });
}

export async function PATCH(request: Request) {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const rl = checkRateLimit(getClientIdentifier(request, session.userId), 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const raw = await request.json().catch(() => null);
  const parsed = profileUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid input', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const data = parsed.data;
  const profilePatch: Record<string, unknown> = {};
  if (data.username !== undefined) profilePatch.username = data.username;
  if (data.display_name !== undefined) profilePatch.display_name = data.display_name;
  if (data.bio !== undefined) profilePatch.bio = data.bio;
  if (data.visibility !== undefined) profilePatch.visibility = data.visibility;
  if (data.avatar_url !== undefined) profilePatch.avatar_url = data.avatar_url;

  if (Object.keys(profilePatch).length > 0) {
    const { error } = await supabase
      .from('profiles')
      .update(profilePatch)
      .eq('id', session.userId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
  }

  if (data.preferences) {
    const { error } = await supabase
      .from('user_preferences')
      .upsert({ user_id: session.userId, ...data.preferences }, { onConflict: 'user_id' });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (data.settings) {
    const { error } = await supabase
      .from('user_settings')
      .upsert({ user_id: session.userId, ...data.settings }, { onConflict: 'user_id' });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (data.interest_category_ids) {
    await supabase.from('user_interests').delete().eq('user_id', session.userId);
    if (data.interest_category_ids.length > 0) {
      await supabase.from('user_interests').insert(
        data.interest_category_ids.map((cid) => ({
          user_id: session.userId,
          category_id: cid,
        }))
      );
    }
  }

  const { data: updated } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', session.userId)
    .single();

  return NextResponse.json({ profile: updated });
}
