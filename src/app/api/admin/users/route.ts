import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { adminUserRoleSchema } from '@/lib/validations';

export async function GET() {
  const { errorResponse, session } = await requireApiAuth(['admin']);
  if (errorResponse || !session) return errorResponse!;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, primary_role, visibility, current_streak, xp_points, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ users: data ?? [] });
}

export async function PATCH(request: Request) {
  const { errorResponse, session } = await requireApiAuth(['admin']);
  if (errorResponse || !session) return errorResponse!;

  const raw = await request.json().catch(() => null);
  const parsed = adminUserRoleSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const { user_id, primary_role } = parsed.data;
  const { error } = await supabase
    .from('profiles')
    .update({ primary_role })
    .eq('id', user_id);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await supabase.from('user_roles').upsert(
    {
      user_id,
      role: primary_role,
      granted_by: session.userId,
    },
    { onConflict: 'user_id,role' }
  );

  await supabase.from('audit_logs').insert({
    actor_id: session.userId,
    action: 'change_user_role',
    entity_type: 'profile',
    entity_id: user_id,
    details: { primary_role },
  });

  return NextResponse.json({ ok: true });
}
