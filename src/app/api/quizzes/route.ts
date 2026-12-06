import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { quizSubmitSchema } from '@/lib/validations';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

export async function POST(request: Request) {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const rl = checkRateLimit(getClientIdentifier(request, session.userId), 30, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

  const raw = await request.json().catch(() => null);
  const parsed = quizSubmitSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid quiz submission', details: parsed.error.flatten() }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const { data: quiz } = await supabase
    .from('quizzes')
    .select('id, passing_score, quiz_questions(id, explanation, quiz_options(id, is_correct))')
    .eq('id', parsed.data.quiz_id)
    .maybeSingle();

  if (!quiz) {
    return NextResponse.json({ error: 'Quiz not found' }, { status: 404 });
  }

  const questions = (quiz.quiz_questions ?? []) as Array<{
    id: string;
    explanation: string;
    quiz_options: Array<{ id: string; is_correct: boolean }>;
  }>;

  let correctCount = 0;
  const gradedAnswers: Array<{
    question_id: string;
    selected_option_id: string;
    is_correct: boolean;
    explanation: string;
  }> = [];

  for (const ans of parsed.data.answers) {
    const q = questions.find((item) => item.id === ans.question_id);
    if (!q) continue;
    const opt = q.quiz_options.find((o) => o.id === ans.selected_option_id);
    const isCorrect = Boolean(opt?.is_correct);
    if (isCorrect) correctCount += 1;
    gradedAnswers.push({
      question_id: q.id,
      selected_option_id: ans.selected_option_id,
      is_correct: isCorrect,
      explanation: q.explanation,
    });
  }

  const totalQuestions = Math.max(1, questions.length);
  const score = Math.round((correctCount / totalQuestions) * 100);
  const passed = score >= quiz.passing_score;

  const { data: attempt, error } = await supabase
    .from('quiz_attempts')
    .insert({
      user_id: session.userId,
      quiz_id: quiz.id,
      score,
      passed,
    })
    .select()
    .single();

  if (error || !attempt) {
    return NextResponse.json({ error: error?.message ?? 'Failed to record attempt' }, { status: 400 });
  }

  if (gradedAnswers.length > 0) {
    await supabase.from('quiz_answers').insert(
      gradedAnswers.map((g) => ({
        attempt_id: attempt.id,
        question_id: g.question_id,
        selected_option_id: g.selected_option_id,
        is_correct: g.is_correct,
      }))
    );
  }

  if (passed) {
    const today = new Date().toISOString().slice(0, 10);
    const { data: streak } = await supabase
      .from('learning_streaks')
      .select('*')
      .eq('user_id', session.userId)
      .eq('activity_date', today)
      .maybeSingle();

    await supabase.from('learning_streaks').upsert(
      {
        user_id: session.userId,
        activity_date: today,
        minutes_learned: (streak?.minutes_learned ?? 0) + 5,
        lessons_completed: streak?.lessons_completed ?? 0,
        quizzes_passed: (streak?.quizzes_passed ?? 0) + 1,
      },
      { onConflict: 'user_id,activity_date' }
    );
  }

  return NextResponse.json({
    attempt,
    score,
    passed,
    correctCount,
    totalQuestions,
    results: gradedAnswers,
  });
}
