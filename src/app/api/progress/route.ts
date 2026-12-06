import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { learningGoalCreateSchema, progressUpdateSchema } from '@/lib/validations';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

export async function GET() {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const [{ data: progress }, { data: completed }, { data: streaks }, { data: goals }, { data: quizAttempts }] =
    await Promise.all([
      supabase
        .from('user_learning_progress')
        .select('*, lessons(id, slug, title, level, reading_time_minutes), topics(id, slug, name)')
        .eq('user_id', session.userId)
        .order('last_viewed_at', { ascending: false }),
      supabase
        .from('completed_lessons')
        .select('*, lessons(id, slug, title, level)')
        .eq('user_id', session.userId)
        .order('completed_at', { ascending: false }),
      supabase
        .from('learning_streaks')
        .select('*')
        .eq('user_id', session.userId)
        .order('activity_date', { ascending: false })
        .limit(30),
      supabase
        .from('learning_goals')
        .select('*')
        .eq('user_id', session.userId)
        .order('created_at', { ascending: false }),
      supabase
        .from('quiz_attempts')
        .select('*, quizzes(id, title)')
        .eq('user_id', session.userId)
        .order('completed_at', { ascending: false })
        .limit(20),
    ]);

  return NextResponse.json({
    progress: progress ?? [],
    completed: completed ?? [],
    streaks: streaks ?? [],
    goals: goals ?? [],
    quizAttempts: quizAttempts ?? [],
  });
}

export async function POST(request: Request) {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const rl = checkRateLimit(getClientIdentifier(request, session.userId), 60, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

  const raw = await request.json().catch(() => null);
  const parsed = progressUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid payload', details: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const { lesson_id, topic_id, progress_percent, last_section, minutes_spent } = parsed.data;
  const computedStatus =
    parsed.data.status ?? (progress_percent >= 100 ? 'completed' : progress_percent > 0 ? 'in_progress' : 'not_started');

  const nowIso = new Date().toISOString();
  const { data: updatedProgress, error } = await supabase
    .from('user_learning_progress')
    .upsert(
      {
        user_id: session.userId,
        lesson_id,
        topic_id,
        progress_percent,
        last_section: last_section ?? 'introduction',
        status: computedStatus,
        last_viewed_at: nowIso,
      },
      { onConflict: 'user_id,lesson_id' }
    )
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  let newlyCompleted = false;
  if (computedStatus === 'completed') {
    const { data: existingComp } = await supabase
      .from('completed_lessons')
      .select('id')
      .eq('user_id', session.userId)
      .eq('lesson_id', lesson_id)
      .maybeSingle();

    if (!existingComp) {
      await supabase.from('completed_lessons').insert({
        user_id: session.userId,
        lesson_id,
      });
      newlyCompleted = true;
    }
  }

  // Update daily learning streak record
  const today = nowIso.slice(0, 10);
  const { data: todayStreak } = await supabase
    .from('learning_streaks')
    .select('*')
    .eq('user_id', session.userId)
    .eq('activity_date', today)
    .maybeSingle();

  const addedMinutes = minutes_spent ?? 3;
  await supabase.from('learning_streaks').upsert(
    {
      user_id: session.userId,
      activity_date: today,
      minutes_learned: (todayStreak?.minutes_learned ?? 0) + addedMinutes,
      lessons_completed: (todayStreak?.lessons_completed ?? 0) + (newlyCompleted ? 1 : 0),
      quizzes_passed: todayStreak?.quizzes_passed ?? 0,
    },
    { onConflict: 'user_id,activity_date' }
  );

  if (newlyCompleted) {
    const nextStreak = session.profile.current_streak + (todayStreak ? 0 : 1);
    await supabase
      .from('profiles')
      .update({
        xp_points: session.profile.xp_points + 25,
        current_streak: Math.max(1, nextStreak),
        longest_streak: Math.max(session.profile.longest_streak, Math.max(1, nextStreak)),
      })
      .eq('id', session.userId);
  }

  return NextResponse.json({ progress: updatedProgress, newlyCompleted });
}

export async function PUT(request: Request) {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const raw = await request.json().catch(() => null);
  const parsed = learningGoalCreateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid goal', details: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const { data, error } = await supabase
    .from('learning_goals')
    .insert({
      user_id: session.userId,
      title: parsed.data.title,
      target_category_id: parsed.data.target_category_id ?? null,
      target_lessons: parsed.data.target_lessons,
      target_date: parsed.data.target_date ?? null,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ goal: data }, { status: 201 });
}
