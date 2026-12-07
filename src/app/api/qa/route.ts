import { NextResponse } from 'next/server';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { acceptAnswerSchema, createAnswerSchema, createQuestionSchema } from '@/lib/validations';
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim();
  const questionId = searchParams.get('id');

  const supabase = createSupabasePublicClient();
  if (!supabase) return NextResponse.json({ isLiveDatabase: false, questions: [] });

  if (questionId) {
    const [{ data: question }, { data: answers }] = await Promise.all([
      supabase
        .from('questions')
        .select('*, profiles(id, username, display_name), categories(slug, name)')
        .eq('id', questionId)
        .maybeSingle(),
      supabase
        .from('answers')
        .select('*, profiles(id, username, display_name)')
        .eq('question_id', questionId)
        .eq('status', 'active')
        .order('is_accepted', { ascending: false })
        .order('score', { ascending: false }),
    ]);

    return NextResponse.json({ isLiveDatabase: true, question, answers: answers ?? [] });
  }

  let query = supabase
    .from('questions')
    .select('*, profiles(id, username, display_name), categories(slug, name)')
    .neq('status', 'removed')
    .order('created_at', { ascending: false })
    .limit(30);

  if (q) {
    query = query.or(`title.ilike.%${q}%,details.ilike.%${q}%`);
  }

  const { data } = await query;
  return NextResponse.json({ isLiveDatabase: true, questions: data ?? [] });
}

export async function POST(request: Request) {
  const { errorResponse, session } = await requireApiAuth();
  if (errorResponse || !session) return errorResponse!;

  const rl = checkRateLimit(getClientIdentifier(request, session.userId), 20, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

  const raw = await request.json().catch(() => null);
  const action = raw?.action ?? 'question';

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  if (action === 'answer') {
    const parsed = createAnswerSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid answer', details: parsed.error.flatten() }, { status: 400 });
    }

    const { data: answer, error } = await supabase
      .from('answers')
      .insert({
        question_id: parsed.data.question_id,
        author_id: session.userId,
        body: parsed.data.body.trim(),
      })
      .select('*, profiles(id, username, display_name)')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    const { data: qRow } = await supabase
      .from('questions')
      .select('author_id, title')
      .eq('id', parsed.data.question_id)
      .maybeSingle();

    if (qRow && qRow.author_id !== session.userId) {
      await supabase.from('notifications').insert({
        recipient_id: qRow.author_id,
        actor_id: session.userId,
        type: 'answer',
        title: `${session.profile.display_name} answered your question`,
        body: qRow.title,
        link_url: `/qa?id=${parsed.data.question_id}`,
      });
    }

    return NextResponse.json({ answer }, { status: 201 });
  }

  if (action === 'accept') {
    const parsed = acceptAnswerSchema.safeParse(raw);
    if (!parsed.success) return NextResponse.json({ error: 'Invalid accept payload' }, { status: 400 });

    const { data: qRow } = await supabase
      .from('questions')
      .select('author_id')
      .eq('id', parsed.data.question_id)
      .maybeSingle();

    if (!qRow || qRow.author_id !== session.userId) {
      return NextResponse.json({ error: 'Only the question author can accept an answer' }, { status: 403 });
    }

    await supabase
      .from('answers')
      .update({ is_accepted: false })
      .eq('question_id', parsed.data.question_id);

    await supabase
      .from('answers')
      .update({ is_accepted: true })
      .eq('id', parsed.data.answer_id);

    await supabase
      .from('questions')
      .update({ accepted_answer_id: parsed.data.answer_id })
      .eq('id', parsed.data.question_id);

    return NextResponse.json({ ok: true });
  }

  const parsed = createQuestionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid question', details: parsed.error.flatten() }, { status: 400 });
  }

  const { data: question, error } = await supabase
    .from('questions')
    .insert({
      author_id: session.userId,
      title: parsed.data.title.trim(),
      details: parsed.data.details.trim(),
      category_id: parsed.data.category_id ?? null,
      topic_id: parsed.data.topic_id ?? null,
    })
    .select('*, profiles(id, username, display_name)')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ question }, { status: 201 });
}
