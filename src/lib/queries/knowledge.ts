import { cacheLife, cacheTag } from 'next/cache';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { isSupabaseConfigured } from '@/lib/env';
import {
  ALL_CURRICULUM_CATEGORIES,
  INITIAL_COMMUNITIES,
  INITIAL_LEARNING_PATHS,
} from '@/data/curriculum-taxonomy';
import { FEATURED_ARTICLES, FEATURED_LESSONS } from '@/data/featured-lessons';
import type {
  CategoryRecord,
  DomainGroup,
  LessonRecord,
  SubjectRecord,
  TopicRecord,
} from '@/types/database';

export interface KnowledgeCatalogResult {
  isLiveDatabase: boolean;
  categories: Array<
    CategoryRecord & {
      subjectCount: number;
      subjects: Array<
        SubjectRecord & {
          topics: TopicRecord[];
        }
      >;
    }
  >;
}

export async function getKnowledgeCatalog(domainFilter?: DomainGroup): Promise<KnowledgeCatalogResult> {
  'use cache';
  cacheLife('minutes');
  cacheTag('curriculum');

  const supabase = createSupabasePublicClient();

  if (supabase) {
    let catQuery = supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });
    if (domainFilter) {
      catQuery = catQuery.eq('domain_group', domainFilter);
    }

    const [{ data: cats }, { data: subs }, { data: tops }] = await Promise.all([
      catQuery,
      supabase.from('subjects').select('*').order('sort_order', { ascending: true }),
      supabase.from('topics').select('*').order('sort_order', { ascending: true }),
    ]);

    if (cats && cats.length > 0) {
      const topicsBySubject = new Map<string, TopicRecord[]>();
      for (const t of (tops ?? []) as TopicRecord[]) {
        const arr = topicsBySubject.get(t.subject_id) ?? [];
        arr.push(t);
        topicsBySubject.set(t.subject_id, arr);
      }

      const subjectsByCategory = new Map<
        string,
        Array<SubjectRecord & { topics: TopicRecord[] }>
      >();
      for (const s of (subs ?? []) as SubjectRecord[]) {
        const arr = subjectsByCategory.get(s.category_id) ?? [];
        arr.push({ ...s, topics: topicsBySubject.get(s.id) ?? [] });
        subjectsByCategory.set(s.category_id, arr);
      }

      return {
        isLiveDatabase: true,
        categories: (cats as CategoryRecord[]).map((c) => {
          const catSubjects = subjectsByCategory.get(c.id) ?? [];
          return {
            ...c,
            subjectCount: catSubjects.length,
            subjects: catSubjects,
          };
        }),
      };
    }
  }

  // Fallback read-only taxonomy preview when Supabase credentials are not yet configured
  const filtered = domainFilter
    ? ALL_CURRICULUM_CATEGORIES.filter((c) => c.domain_group === domainFilter)
    : ALL_CURRICULUM_CATEGORIES;

  return {
    isLiveDatabase: isSupabaseConfigured(),
    categories: filtered.map((c, idx) => ({
      id: `preview-cat-${c.slug}`,
      code: c.code,
      slug: c.slug,
      name: c.name,
      description: c.description,
      domain_group: c.domain_group,
      icon_name: c.icon_name,
      accent_color: c.accent_color,
      sort_order: idx + 1,
      is_featured: c.is_featured,
      subjectCount: c.subjects.length,
      subjects: c.subjects.map((s, sIdx) => ({
        id: `preview-sub-${s.slug}`,
        category_id: `preview-cat-${c.slug}`,
        slug: s.slug,
        name: s.name,
        description: s.description,
        difficulty_overview: 'Beginner to Advanced',
        sort_order: sIdx + 1,
        topics: (s.topics && s.topics.length > 0
          ? s.topics
          : [
              {
                slug: `topic-${s.slug}`,
                name: `${s.name} — Core Foundations`,
                summary: `Foundational principles, terminology, real-world applications, and key frameworks in ${s.name}.`,
                difficulty: 'beginner' as const,
                program_type: s.program_type ?? ('general' as const),
                jurisdiction: s.jurisdiction ?? null,
                metadata: {},
              },
            ]
        ).map((t, tIdx) => ({
          id: `preview-topic-${t.slug}`,
          subject_id: `preview-sub-${s.slug}`,
          slug: t.slug,
          name: t.name,
          summary: t.summary,
          difficulty: t.difficulty,
          estimated_minutes: 12,
          is_featured: idx < 5 && tIdx === 0,
          program_type: t.program_type ?? 'general',
          jurisdiction: t.jurisdiction ?? null,
          metadata: t.metadata ?? {},
          sort_order: tIdx + 1,
        })),
      })),
    })),
  };
}

export async function getPlatformStats() {
  'use cache';
  cacheLife('minutes');
  cacheTag('curriculum');

  const supabase = createSupabasePublicClient();
  if (supabase) {
    const [cats, subs, tops, lessons, posts, users] = await Promise.all([
      supabase.from('categories').select('*', { count: 'exact', head: true }),
      supabase.from('subjects').select('*', { count: 'exact', head: true }),
      supabase.from('topics').select('*', { count: 'exact', head: true }),
      supabase.from('lessons').select('*', { count: 'exact', head: true }).eq('status', 'published'),
      supabase.from('posts').select('*', { count: 'exact', head: true }).eq('status', 'active'),
      supabase.from('profiles').select('*', { count: 'exact', head: true }),
    ]);

    if ((cats.count ?? 0) > 0) {
      return {
        isLiveDatabase: true,
        categoriesCount: cats.count ?? 0,
        subjectsCount: subs.count ?? 0,
        topicsCount: tops.count ?? 0,
        publishedLessonsCount: lessons.count ?? 0,
        communityPostsCount: posts.count ?? 0,
        registeredScholarsCount: users.count ?? 0,
      };
    }
  }

  // Honest curriculum structure counts without fabricating users or posts
  const categoriesCount = ALL_CURRICULUM_CATEGORIES.length;
  const subjectsCount = ALL_CURRICULUM_CATEGORIES.reduce((sum, c) => sum + c.subjects.length, 0);
  const topicsCount = ALL_CURRICULUM_CATEGORIES.reduce(
    (sum, c) =>
      sum +
      c.subjects.reduce((sSum, s) => sSum + (s.topics?.length ? s.topics.length : 1), 0),
    0
  );

  return {
    isLiveDatabase: false,
    categoriesCount,
    subjectsCount,
    topicsCount,
    publishedLessonsCount: FEATURED_LESSONS.length,
    communityPostsCount: 0,
    registeredScholarsCount: 0,
  };
}

export async function getTopicWithLessons(topicSlug: string) {
  'use cache';
  cacheLife('minutes');
  cacheTag('curriculum');

  const supabase = createSupabasePublicClient();
  if (supabase) {
    const { data: topic } = await supabase
      .from('topics')
      .select(`
        *,
        subjects (
          id, slug, name, category_id,
          categories ( id, code, slug, name, domain_group, accent_color )
        )
      `)
      .eq('slug', topicSlug)
      .maybeSingle();

    if (topic) {
      const { data: lessons } = await supabase
        .from('lessons')
        .select('*')
        .eq('topic_id', topic.id)
        .eq('status', 'published')
        .order('level', { ascending: true });

      const lessonIds = (lessons ?? []).map((l) => l.id);
      const [{ data: refs }, { data: res }, { data: quizzes }] =
        lessonIds.length > 0
          ? await Promise.all([
              supabase.from('lesson_references').select('*').in('lesson_id', lessonIds).order('sort_order'),
              supabase.from('lesson_resources').select('*').in('lesson_id', lessonIds).order('sort_order'),
              supabase
                .from('quizzes')
                .select('*, quiz_questions(*, quiz_options(id, question_id, option_text, sort_order))')
                .in('lesson_id', lessonIds),
            ])
          : [{ data: [] }, { data: [] }, { data: [] }];

      return {
        isLiveDatabase: true,
        topic,
        lessons: (lessons ?? []) as LessonRecord[],
        references: refs ?? [],
        resources: res ?? [],
        quizzes: quizzes ?? [],
      };
    }
  }

  // Fallback lookup in static curriculum taxonomy & featured lessons
  const catalog = await getKnowledgeCatalog();
  for (const cat of catalog.categories) {
    for (const sub of cat.subjects) {
      const foundTopic = sub.topics.find((t) => t.slug === topicSlug);
      if (foundTopic) {
        const matchedLessons = FEATURED_LESSONS.filter((l) => l.topic_slug === topicSlug);
        return {
          isLiveDatabase: false,
          topic: {
            ...foundTopic,
            subjects: {
              id: sub.id,
              slug: sub.slug,
              name: sub.name,
              category_id: cat.id,
              categories: {
                id: cat.id,
                code: cat.code,
                slug: cat.slug,
                name: cat.name,
                domain_group: cat.domain_group,
                accent_color: cat.accent_color,
              },
            },
          },
          lessons: matchedLessons.map((l) => ({
            id: `preview-lesson-${l.slug}`,
            topic_id: foundTopic.id,
            slug: l.slug,
            title: l.title,
            level: l.level,
            status: 'published' as const,
            reading_time_minutes: l.reading_time_minutes,
            author_id: null,
            editor_id: null,
            content: l.content,
            is_daily_feature: l.is_daily_feature,
            is_time_sensitive: l.is_time_sensitive ?? false,
            original_published_at: null,
            last_verified_at: null,
            verification_status: l.verification_status,
            jurisdiction: l.jurisdiction ?? null,
            published_at: null,
            updated_at: new Date().toISOString(),
          })),
          references: matchedLessons.flatMap((l) =>
            l.references.map((r, i) => ({
              id: `ref-${l.slug}-${i}`,
              lesson_id: `preview-lesson-${l.slug}`,
              ...r,
            }))
          ),
          resources: matchedLessons.flatMap((l) =>
            l.resources.map((r, i) => ({
              id: `res-${l.slug}-${i}`,
              lesson_id: `preview-lesson-${l.slug}`,
              ...r,
            }))
          ),
          quizzes: matchedLessons
            .filter((l) => l.quiz)
            .map((l) => ({
              id: `quiz-${l.slug}`,
              lesson_id: `preview-lesson-${l.slug}`,
              title: l.quiz!.title,
              passing_score: l.quiz!.passing_score,
              quiz_questions: l.quiz!.questions.map((q, qIdx) => ({
                id: `qq-${l.slug}-${qIdx}`,
                question_text: q.question_text,
                explanation: q.explanation,
                difficulty: q.difficulty,
                sort_order: qIdx + 1,
                quiz_options: q.options.map((o, oIdx) => ({
                  id: `qo-${l.slug}-${qIdx}-${oIdx}`,
                  question_id: `qq-${l.slug}-${qIdx}`,
                  option_text: o.option_text,
                  is_correct: o.is_correct,
                  sort_order: oIdx + 1,
                })),
              })),
            })),
        };
      }
    }
  }

  return null;
}

export async function getFeaturedHomepageData() {
  'use cache';
  cacheLife('minutes');
  cacheTag('curriculum');

  const supabase = createSupabasePublicClient();
  if (supabase) {
    const [{ data: dailyLesson }, { data: paths }, { data: articles }, { data: communities }] =
      await Promise.all([
        supabase
          .from('lessons')
          .select('*, topics(slug, name)')
          .eq('status', 'published')
          .eq('is_daily_feature', true)
          .limit(1)
          .maybeSingle(),
        supabase
          .from('learning_paths')
          .select('*, learning_path_topics(count)')
          .eq('status', 'published')
          .order('is_featured', { ascending: false })
          .limit(4),
        supabase
          .from('knowledge_articles')
          .select('id, slug, title, summary, temporal_status, jurisdiction, updated_at')
          .eq('status', 'published')
          .order('updated_at', { ascending: false })
          .limit(4),
        supabase
          .from('communities')
          .select('id, slug, name, description, banner_color, member_count')
          .order('member_count', { ascending: false })
          .limit(8),
      ]);

    if ((paths?.length ?? 0) > 0 || (articles?.length ?? 0) > 0) {
      return {
        isLiveDatabase: true,
        dailyLesson,
        learningPaths: paths ?? [],
        articles: articles ?? [],
        communities: communities ?? [],
      };
    }
  }

  return {
    isLiveDatabase: false,
    dailyLesson: {
      slug: FEATURED_LESSONS[0].slug,
      title: FEATURED_LESSONS[0].title,
      reading_time_minutes: FEATURED_LESSONS[0].reading_time_minutes,
      level: FEATURED_LESSONS[0].level,
      content: FEATURED_LESSONS[0].content,
      topics: {
        slug: FEATURED_LESSONS[0].topic_slug,
        name: 'First Principles Thinking — Core Foundations',
      },
    },
    learningPaths: INITIAL_LEARNING_PATHS.map((p) => ({
      id: p.slug,
      slug: p.slug,
      title: p.title,
      description: p.description,
      difficulty: p.difficulty,
      estimated_hours: p.estimated_hours,
      icon_name: p.icon_name,
    })),
    articles: FEATURED_ARTICLES.map((a) => ({
      id: a.slug,
      slug: a.slug,
      title: a.title,
      summary: a.summary,
      temporal_status: a.temporal_status,
      jurisdiction: a.jurisdiction,
      updated_at: a.last_verified_at,
    })),
    communities: INITIAL_COMMUNITIES.map((c) => ({
      id: c.slug,
      slug: c.slug,
      name: c.name,
      description: c.description,
      banner_color: c.banner_color,
      member_count: 0,
    })),
  };
}

export async function getPublishedArticles() {
  'use cache';
  cacheLife('minutes');
  cacheTag('curriculum');

  const supabase = createSupabasePublicClient();
  if (supabase) {
    const { data } = await supabase
      .from('knowledge_articles')
      .select('slug, title, summary, temporal_status, jurisdiction, last_verified_at')
      .eq('status', 'published')
      .order('updated_at', { ascending: false });

    if (data && data.length > 0) {
      return { isLiveDatabase: true, articles: data };
    }
  }

  return {
    isLiveDatabase: isSupabaseConfigured(),
    articles: FEATURED_ARTICLES.map((a) => ({
      slug: a.slug,
      title: a.title,
      summary: a.summary,
      temporal_status: a.temporal_status,
      jurisdiction: a.jurisdiction,
      last_verified_at: a.last_verified_at,
    })),
  };
}

export async function getPublishedArticleBySlug(slug: string) {
  'use cache';
  cacheLife('minutes');
  cacheTag('curriculum');

  const supabase = createSupabasePublicClient();
  if (supabase) {
    const { data } = await supabase
      .from('knowledge_articles')
      .select('*')
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();

    if (data) {
      const { data: revs } = await supabase
        .from('article_revisions')
        .select('version_number, change_summary, created_at')
        .eq('article_id', data.id)
        .order('version_number', { ascending: false });

      return { article: data, revisions: revs ?? [] };
    }
  }

  const fallback = FEATURED_ARTICLES.find((a) => a.slug === slug) ?? null;
  return fallback ? { article: fallback, revisions: [] } : null;
}
