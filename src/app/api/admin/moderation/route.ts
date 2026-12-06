import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { adminAnnouncementSchema, moderationActionSchema } from '@/lib/validations';

export async function GET() {
  const { errorResponse, session } = await requireApiAuth(['admin', 'moderator']);
  if (errorResponse || !session) return errorResponse!;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const [{ data: reports }, { data: actions }, { data: announcements }] = await Promise.all([
    supabase
      .from('content_reports')
      .select('*, profiles!content_reports_reporter_id_fkey(username, display_name)')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('moderation_actions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(20),
  ]);

  return NextResponse.json({
    reports: reports ?? [],
    actions: actions ?? [],
    announcements: announcements ?? [],
  });
}

export async function POST(request: Request) {
  const { errorResponse, session } = await requireApiAuth(['admin', 'moderator']);
  if (errorResponse || !session) return errorResponse!;

  const raw = await request.json().catch(() => null);
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  if (raw?.kind === 'announcement') {
    if (session.profile.primary_role !== 'admin') {
      return NextResponse.json({ error: 'Only admins can publish announcements' }, { status: 403 });
    }
    const parsedAnn = adminAnnouncementSchema.safeParse(raw.payload);
    if (!parsedAnn.success) {
      return NextResponse.json({ error: parsedAnn.error.flatten() }, { status: 400 });
    }
    const { data, error } = await supabase
      .from('announcements')
      .insert({ ...parsedAnn.data, created_by: session.userId })
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ announcement: data }, { status: 201 });
  }

  const parsed = moderationActionSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { report_id, target_type, target_id, action, reason } = parsed.data;

  if (target_type === 'post') {
    if (action === 'remove') await supabase.from('posts').update({ status: 'removed' }).eq('id', target_id);
    if (action === 'restore') await supabase.from('posts').update({ status: 'active' }).eq('id', target_id);
    if (action === 'lock') await supabase.from('posts').update({ is_locked: true }).eq('id', target_id);
    if (action === 'unlock') await supabase.from('posts').update({ is_locked: false }).eq('id', target_id);
    if (action === 'pin') await supabase.from('posts').update({ is_pinned: true }).eq('id', target_id);
  } else if (target_type === 'comment' && (action === 'remove' || action === 'restore')) {
    await supabase
      .from('comments')
      .update({ status: action === 'remove' ? 'removed' : 'active' })
      .eq('id', target_id);
  } else if (target_type === 'answer' && (action === 'remove' || action === 'restore')) {
    await supabase
      .from('answers')
      .update({ status: action === 'remove' ? 'removed' : 'active' })
      .eq('id', target_id);
  } else if (target_type === 'question' && (action === 'remove' || action === 'restore')) {
    await supabase
      .from('questions')
      .update({ status: action === 'remove' ? 'removed' : 'open' })
      .eq('id', target_id);
  }

  if (report_id) {
    await supabase
      .from('content_reports')
      .update({
        status: action === 'dismiss_report' ? 'dismissed' : 'resolved',
        resolved_by: session.userId,
        resolution_note: reason,
      })
      .eq('id', report_id);
  }

  await supabase.from('moderation_actions').insert({
    moderator_id: session.userId,
    target_type,
    target_id,
    action,
    reason,
  });

  return NextResponse.json({ ok: true });
}
