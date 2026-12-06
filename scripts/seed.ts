/**
 * ARETE Platform — Idempotent Database Seeder
 * Usage: npx tsx scripts/seed.ts
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local or environment.
 */
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();
import { createClient } from '@supabase/supabase-js';
import {
  ALL_CURRICULUM_CATEGORIES,
  INITIAL_COMMUNITIES,
  INITIAL_LEARNING_PATHS,
} from '../src/data/curriculum-taxonomy';
import { FEATURED_ARTICLES, FEATURED_LESSONS } from '../src/data/featured-lessons';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Copy .env.example to .env.local and fill in your Supabase credentials.'
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  console.log('Starting ARETE curriculum seed...');

  const categoryIdBySlug = new Map<string, string>();
  const subjectIdBySlug = new Map<string, string>();
  const topicIdBySlug = new Map<string, string>();

  // 1. Seed Categories, Subjects, Topics
  for (let cIdx = 0; cIdx < ALL_CURRICULUM_CATEGORIES.length; cIdx++) {
    const cat = ALL_CURRICULUM_CATEGORIES[cIdx];
    const { data: catRow, error: catErr } = await supabase
      .from('categories')
      .upsert(
        {
          code: cat.code,
          slug: cat.slug,
          name: cat.name,
          description: cat.description,
          domain_group: cat.domain_group,
          icon_name: cat.icon_name,
          accent_color: cat.accent_color,
          sort_order: cIdx + 1,
          is_featured: cat.is_featured,
        },
        { onConflict: 'slug' }
      )
      .select('id')
      .single();

    if (catErr || !catRow) {
      throw new Error(`Failed category ${cat.slug}: ${catErr?.message}`);
    }
    categoryIdBySlug.set(cat.slug, catRow.id);

    for (let sIdx = 0; sIdx < cat.subjects.length; sIdx++) {
      const sub = cat.subjects[sIdx];
      const { data: subRow, error: subErr } = await supabase
        .from('subjects')
        .upsert(
          {
            category_id: catRow.id,
            slug: sub.slug,
            name: sub.name,
            description: sub.description,
            sort_order: sIdx + 1,
          },
          { onConflict: 'slug' }
        )
        .select('id')
        .single();

      if (subErr || !subRow) {
        throw new Error(`Failed subject ${sub.slug}: ${subErr?.message}`);
      }
      subjectIdBySlug.set(sub.slug, subRow.id);

      const topicsToInsert =
        sub.topics && sub.topics.length > 0
          ? sub.topics
          : [
              {
                slug: `topic-${sub.slug}`,
                name: `${sub.name} — Core Foundations`,
                summary: `Foundational principles, terminology, real-world applications, and key frameworks in ${sub.name}.`,
                difficulty: 'beginner' as const,
                program_type: sub.program_type ?? ('general' as const),
                jurisdiction: sub.jurisdiction ?? null,
                metadata: {},
              },
            ];

      for (let tIdx = 0; tIdx < topicsToInsert.length; tIdx++) {
        const t = topicsToInsert[tIdx];
        const { data: topicRow, error: topicErr } = await supabase
          .from('topics')
          .upsert(
            {
              subject_id: subRow.id,
              slug: t.slug,
              name: t.name,
              summary: t.summary,
              difficulty: t.difficulty,
              estimated_minutes: 12,
              is_featured: cIdx < 5 && tIdx === 0,
              program_type: t.program_type ?? 'general',
              jurisdiction: t.jurisdiction ?? null,
              metadata: t.metadata ?? {},
              sort_order: tIdx + 1,
            },
            { onConflict: 'slug' }
          )
          .select('id')
          .single();

        if (topicErr || !topicRow) {
          throw new Error(`Failed topic ${t.slug}: ${topicErr?.message}`);
        }
        topicIdBySlug.set(t.slug, topicRow.id);
      }
    }
  }

  console.log(
    `Seeded ${categoryIdBySlug.size} categories, ${subjectIdBySlug.size} subjects, ${topicIdBySlug.size} topics.`
  );

  // 2. Seed Featured Lessons + References + Resources + Quizzes
  for (const lesson of FEATURED_LESSONS) {
    const topicId = topicIdBySlug.get(lesson.topic_slug);
    if (!topicId) {
      console.warn(`Skipping lesson ${lesson.slug}: topic ${lesson.topic_slug} not found`);
      continue;
    }

    const nowIso = new Date().toISOString();
    const { data: lessonRow, error: lessonErr } = await supabase
      .from('lessons')
      .upsert(
        {
          topic_id: topicId,
          slug: lesson.slug,
          title: lesson.title,
          level: lesson.level,
          status: 'published',
          reading_time_minutes: lesson.reading_time_minutes,
          content: lesson.content,
          is_daily_feature: lesson.is_daily_feature,
          is_time_sensitive: lesson.is_time_sensitive ?? false,
          original_published_at: nowIso,
          last_verified_at: nowIso,
          verification_status: lesson.verification_status,
          jurisdiction: lesson.jurisdiction ?? null,
          published_at: nowIso,
        },
        { onConflict: 'slug' }
      )
      .select('id')
      .single();

    if (lessonErr || !lessonRow) {
      throw new Error(`Failed lesson ${lesson.slug}: ${lessonErr?.message}`);
    }

    // Replace references & resources cleanly
    await supabase.from('lesson_references').delete().eq('lesson_id', lessonRow.id);
    if (lesson.references.length > 0) {
      await supabase.from('lesson_references').insert(
        lesson.references.map((r, idx) => ({
          lesson_id: lessonRow.id,
          citation_text: r.citation_text,
          source_title: r.source_title,
          source_url: r.source_url,
          publisher: r.publisher,
          published_year: r.published_year ?? null,
          source_type: r.source_type,
          sort_order: idx + 1,
        }))
      );
    }

    await supabase.from('lesson_resources').delete().eq('lesson_id', lessonRow.id);
    if (lesson.resources.length > 0) {
      await supabase.from('lesson_resources').insert(
        lesson.resources.map((r, idx) => ({
          lesson_id: lessonRow.id,
          resource_type: r.resource_type,
          title: r.title,
          url: r.url,
          author_or_channel: r.author_or_channel,
          description: r.description,
          sort_order: idx + 1,
        }))
      );
    }

    if (lesson.quiz) {
      const { data: existingQuiz } = await supabase
        .from('quizzes')
        .select('id')
        .eq('lesson_id', lessonRow.id)
        .maybeSingle();

      if (!existingQuiz) {
        const { data: quizRow, error: quizErr } = await supabase
          .from('quizzes')
          .insert({
            lesson_id: lessonRow.id,
            topic_id: topicId,
            title: lesson.quiz.title,
            passing_score: lesson.quiz.passing_score,
          })
          .select('id')
          .single();

        if (!quizErr && quizRow) {
          for (let qIdx = 0; qIdx < lesson.quiz.questions.length; qIdx++) {
            const q = lesson.quiz.questions[qIdx];
            const { data: qRow } = await supabase
              .from('quiz_questions')
              .insert({
                quiz_id: quizRow.id,
                question_text: q.question_text,
                explanation: q.explanation,
                difficulty: q.difficulty,
                sort_order: qIdx + 1,
              })
              .select('id')
              .single();

            if (qRow) {
              await supabase.from('quiz_options').insert(
                q.options.map((opt, oIdx) => ({
                  question_id: qRow.id,
                  option_text: opt.option_text,
                  is_correct: opt.is_correct,
                  sort_order: oIdx + 1,
                }))
              );
            }
          }
        }
      }
    }
  }

  // 3. Seed Knowledge Articles
  for (const art of FEATURED_ARTICLES) {
    const categoryId = categoryIdBySlug.get(art.category_slug) ?? null;
    await supabase.from('knowledge_articles').upsert(
      {
        slug: art.slug,
        title: art.title,
        summary: art.summary,
        category_id: categoryId,
        body_sections: art.body_sections,
        infobox: art.infobox,
        footnotes: art.footnotes,
        related_article_slugs: art.related_article_slugs,
        status: 'published',
        is_time_sensitive: art.is_time_sensitive,
        original_published_at: art.original_published_at,
        last_verified_at: art.last_verified_at,
        jurisdiction: art.jurisdiction,
        temporal_status: art.temporal_status,
      },
      { onConflict: 'slug' }
    );
  }

  // 4. Seed Learning Paths
  for (const path of INITIAL_LEARNING_PATHS) {
    const { data: pathRow, error: pathErr } = await supabase
      .from('learning_paths')
      .upsert(
        {
          slug: path.slug,
          title: path.title,
          description: path.description,
          difficulty: path.difficulty,
          estimated_hours: path.estimated_hours,
          icon_name: path.icon_name,
          is_featured: path.is_featured,
          status: 'published',
        },
        { onConflict: 'slug' }
      )
      .select('id')
      .single();

    if (pathErr || !pathRow) continue;

    const targetTopicSlugs =
      'topic_slugs' in path && path.topic_slugs
        ? path.topic_slugs
        : (path.subject_slugs ?? []).map((s) => `topic-${s}`);

    for (let idx = 0; idx < targetTopicSlugs.length; idx++) {
      const tId = topicIdBySlug.get(targetTopicSlugs[idx]);
      if (!tId) continue;
      await supabase
        .from('learning_path_topics')
        .upsert(
          {
            learning_path_id: pathRow.id,
            topic_id: tId,
            step_order: idx + 1,
            is_required: true,
          },
          { onConflict: 'learning_path_id,topic_id' }
        );
    }
  }

  // 5. Seed Communities
  for (const comm of INITIAL_COMMUNITIES) {
    const categoryId = categoryIdBySlug.get(comm.category_slug) ?? null;
    await supabase.from('communities').upsert(
      {
        slug: comm.slug,
        name: comm.name,
        description: comm.description,
        category_id: categoryId,
        icon_name: comm.icon_name,
        banner_color: comm.banner_color,
        rules: comm.rules,
        is_official: true,
      },
      { onConflict: 'slug' }
    );
  }

  console.log('ARETE seed completed successfully.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
