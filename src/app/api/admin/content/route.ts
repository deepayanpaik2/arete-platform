import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { requireApiAuth } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  adminBulkImportSchema,
  adminCategorySchema,
  adminLessonSchema,
  adminSubjectSchema,
  adminTopicSchema,
} from '@/lib/validations';

export async function GET() {
  const { errorResponse, session } = await requireApiAuth(['admin', 'editor']);
  if (errorResponse || !session) return errorResponse!;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  const [{ data: lessons }, { data: articles }] = await Promise.all([
    supabase
      .from('lessons')
      .select('id, slug, title, level, status, verification_status, updated_at, topics(id, slug, name)')
      .order('updated_at', { ascending: false })
      .limit(100),
    supabase
      .from('knowledge_articles')
      .select('id, slug, title, status, temporal_status, updated_at')
      .order('updated_at', { ascending: false })
      .limit(50),
  ]);

  return NextResponse.json({ lessons: lessons ?? [], articles: articles ?? [] });
}

export async function POST(request: Request) {
  const { errorResponse, session } = await requireApiAuth(['admin', 'editor']);
  if (errorResponse || !session) return errorResponse!;

  const raw = await request.json().catch(() => null);
  const kind = raw?.kind as string | undefined;

  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });

  if (kind === 'category') {
    const parsed = adminCategorySchema.safeParse(raw.payload);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const { data, error } = await supabase
      .from('categories')
      .insert(parsed.data)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await supabase.from('audit_logs').insert({
      actor_id: session.userId,
      action: 'create_category',
      entity_type: 'category',
      entity_id: data.id,
      details: { slug: data.slug },
    });
    revalidateTag('curriculum', { expire: 0 });
    return NextResponse.json({ category: data }, { status: 201 });
  }

  if (kind === 'subject') {
    const parsed = adminSubjectSchema.safeParse(raw.payload);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const { data, error } = await supabase
      .from('subjects')
      .insert(parsed.data)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    revalidateTag('curriculum', { expire: 0 });
    return NextResponse.json({ subject: data }, { status: 201 });
  }

  if (kind === 'topic') {
    const parsed = adminTopicSchema.safeParse(raw.payload);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const { data, error } = await supabase
      .from('topics')
      .insert(parsed.data)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    revalidateTag('curriculum', { expire: 0 });
    return NextResponse.json({ topic: data }, { status: 201 });
  }

  if (kind === 'lesson') {
    const parsed = adminLessonSchema.safeParse(raw.payload);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const p = parsed.data;
    const nowIso = new Date().toISOString();
    const { data: lesson, error } = await supabase
      .from('lessons')
      .upsert(
        {
          ...(p.id ? { id: p.id } : {}),
          topic_id: p.topic_id,
          slug: p.slug,
          title: p.title,
          level: p.level,
          status: p.status,
          reading_time_minutes: p.reading_time_minutes,
          is_daily_feature: p.is_daily_feature,
          is_time_sensitive: p.is_time_sensitive,
          jurisdiction: p.jurisdiction ?? null,
          verification_status: p.verification_status,
          content: p.content,
          author_id: session.userId,
          editor_id: session.userId,
          published_at: p.status === 'published' ? nowIso : null,
          last_verified_at: p.verification_status === 'verified' ? nowIso : null,
        },
        { onConflict: 'slug' }
      )
      .select()
      .single();

    if (error || !lesson) {
      return NextResponse.json({ error: error?.message ?? 'Failed to save lesson' }, { status: 400 });
    }

    if (p.references && p.references.length > 0) {
      await supabase.from('lesson_references').delete().eq('lesson_id', lesson.id);
      await supabase.from('lesson_references').insert(
        p.references.map((r, i) => ({
          lesson_id: lesson.id,
          citation_text: r.citation_text,
          source_title: r.source_title,
          source_url: r.source_url || null,
          publisher: r.publisher || null,
          source_type: r.source_type,
          sort_order: i + 1,
        }))
      );
    }

    const { count: revCount } = await supabase
      .from('lesson_revisions')
      .select('*', { count: 'exact', head: true })
      .eq('lesson_id', lesson.id);

    await supabase.from('lesson_revisions').insert({
      lesson_id: lesson.id,
      version_number: (revCount ?? 0) + 1,
      editor_id: session.userId,
      change_summary: p.change_summary ?? `Saved status: ${p.status}`,
      snapshot: { title: p.title, level: p.level, content: p.content },
      status: p.status,
    });

    await supabase.from('audit_logs').insert({
      actor_id: session.userId,
      action: 'upsert_lesson',
      entity_type: 'lesson',
      entity_id: lesson.id,
      details: { slug: lesson.slug, status: lesson.status },
    });

    revalidateTag('curriculum', { expire: 0 });
    return NextResponse.json({ lesson }, { status: 201 });
  }

  if (kind === 'bulk_import') {
    const parsed = adminBulkImportSchema.safeParse(raw.payload);
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    let insertedCount = 0;
    const errors: string[] = [];

    for (const item of parsed.data.items) {
      const { data: cat } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', item.category_slug)
        .maybeSingle();

      if (!cat) {
        errors.push(`Category not found: ${item.category_slug}`);
        continue;
      }

      const subSlug = `${item.category_slug}-${item.subject_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}`;

      const { data: sub } = await supabase
        .from('subjects')
        .upsert(
          {
            category_id: cat.id,
            slug: subSlug,
            name: item.subject_name,
          },
          { onConflict: 'category_id,name' }
        )
        .select('id')
        .single();

      if (!sub) continue;

      const topicSlug = `${subSlug}-${item.topic_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}`;

      const { error: topErr } = await supabase.from('topics').upsert(
        {
          subject_id: sub.id,
          slug: topicSlug,
          name: item.topic_name,
          summary: item.summary,
          difficulty: item.difficulty,
        },
        { onConflict: 'subject_id,name' }
      );

      if (!topErr) insertedCount += 1;
      else errors.push(`${item.topic_name}: ${topErr.message}`);
    }

    revalidateTag('curriculum', { expire: 0 });
    return NextResponse.json({ insertedCount, errors });
  }

  return NextResponse.json({ error: 'Unknown content kind' }, { status: 400 });
}
