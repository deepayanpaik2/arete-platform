import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { notificationReadSchema } from '@/lib/validations';

export async function GET() {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('recipient_id', session.userId)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ notifications: data ?? [] });
}

export async function PATCH(request: Request) {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const raw = await request.json().catch(() => null);
  const parsed = notificationReadSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  if (parsed.data.mark_all) {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', session.userId)
      .eq('is_read', false);
    return NextResponse.json({ ok: true });
  }

  if (parsed.data.notification_id) {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', parsed.data.notification_id)
      .eq('recipient_id', session.userId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Specify notification_id or mark_all' }, { status: 400 });
}
