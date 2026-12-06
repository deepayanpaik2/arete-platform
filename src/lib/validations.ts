import { z } from 'zod';

export const profileUpdateSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(24)
    .regex(/^[a-z0-9_]+$/, 'Username may contain lowercase letters, numbers, and underscores only')
    .optional(),
  display_name: z.string().min(2).max(60).optional(),
  bio: z.string().max(500).optional(),
  visibility: z.enum(['public', 'members', 'private']).optional(),
  avatar_url: z.string().url().nullable().optional(),
  interest_category_ids: z.array(z.string().uuid()).max(20).optional(),
  preferences: z
    .object({
      theme: z.enum(['system', 'light', 'dark']).optional(),
      reduced_motion: z.boolean().optional(),
      email_notifications: z.boolean().optional(),
      daily_goal_minutes: z.number().int().min(5).max(480).optional(),
      default_difficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
    })
    .optional(),
  settings: z
    .object({
      show_learning_stats: z.boolean().optional(),
      show_community_activity: z.boolean().optional(),
      allow_mentions: z.boolean().optional(),
    })
    .optional(),
});

export const progressUpdateSchema = z.object({
  lesson_id: z.string().uuid(),
  topic_id: z.string().uuid(),
  progress_percent: z.number().int().min(0).max(100),
  last_section: z.string().max(64).optional(),
  status: z.enum(['not_started', 'in_progress', 'completed']).optional(),
  minutes_spent: z.number().int().min(1).max(180).optional(),
});

export const bookmarkToggleSchema = z.object({
  lesson_id: z.string().uuid(),
});

export const learningGoalCreateSchema = z.object({
  title: z.string().min(3).max(140),
  target_category_id: z.string().uuid().nullable().optional(),
  target_lessons: z.number().int().min(1).max(200),
  target_date: z.string().nullable().optional(),
});

export const quizSubmitSchema = z.object({
  quiz_id: z.string().uuid(),
  answers: z
    .array(
      z.object({
        question_id: z.string().uuid(),
        selected_option_id: z.string().uuid(),
      })
    )
    .min(1),
});

export const createPostSchema = z
  .object({
    community_id: z.string().uuid(),
    title: z.string().min(5).max(220),
    post_type: z.enum(['text', 'link']),
    body: z.string().max(15000).optional(),
    link_url: z.string().url().optional().or(z.literal('')),
  })
  .refine(
    (val) =>
      val.post_type === 'text'
        ? Boolean(val.body && val.body.trim().length >= 10)
        : Boolean(val.link_url && val.link_url.trim().length > 0),
    {
      message: 'Text posts require at least 10 characters; link posts require a valid URL.',
    }
  );

export const createCommentSchema = z.object({
  post_id: z.string().uuid(),
  parent_id: z.string().uuid().nullable().optional(),
  body: z.string().min(2).max(6000),
});

export const voteSchema = z.object({
  target_type: z.enum(['post', 'comment', 'answer']),
  target_id: z.string().uuid(),
  vote_value: z.union([z.literal(1), z.literal(-1), z.literal(0)]),
});

export const reportSchema = z.object({
  target_type: z.enum(['post', 'comment', 'question', 'answer', 'lesson', 'article']),
  target_id: z.string().uuid(),
  reason: z.string().min(3).max(120),
  details: z.string().max(1000).optional(),
});

export const createQuestionSchema = z.object({
  title: z.string().min(10).max(240),
  details: z.string().min(10).max(8000),
  category_id: z.string().uuid().nullable().optional(),
  topic_id: z.string().uuid().nullable().optional(),
});

export const createAnswerSchema = z.object({
  question_id: z.string().uuid(),
  body: z.string().min(15).max(15000),
});

export const acceptAnswerSchema = z.object({
  question_id: z.string().uuid(),
  answer_id: z.string().uuid(),
});

export const followToggleSchema = z.object({
  target_type: z.enum(['user', 'community', 'question']),
  target_id: z.string().uuid(),
});

export const notificationReadSchema = z.object({
  notification_id: z.string().uuid().optional(),
  mark_all: z.boolean().optional(),
});

export const adminCategorySchema = z.object({
  code: z.string().min(1).max(16),
  slug: z.string().min(2).max(120).regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(120),
  description: z.string().max(1000).default(''),
  domain_group: z.enum(['core', 'india', 'sports']).default('core'),
  icon_name: z.string().max(40).default('BookOpen'),
  accent_color: z.string().max(20).default('#1B3B5A'),
  is_featured: z.boolean().default(false),
});

export const adminSubjectSchema = z.object({
  category_id: z.string().uuid(),
  slug: z.string().min(2).max(140).regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(140),
  description: z.string().max(1000).default(''),
  difficulty_overview: z.string().max(100).default('Beginner to Advanced'),
});

export const adminTopicSchema = z.object({
  subject_id: z.string().uuid(),
  slug: z.string().min(2).max(140).regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(160),
  summary: z.string().max(1500).default(''),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  estimated_minutes: z.number().int().min(3).max(240).default(15),
  program_type: z
    .enum([
      'general',
      'india',
      'india_state',
      'india_ut',
      'west_bengal',
      'odisha',
      'current_affairs',
      'sports',
    ])
    .default('general'),
  jurisdiction: z.string().max(120).nullable().optional(),
});

export const adminLessonSchema = z.object({
  id: z.string().uuid().optional(),
  topic_id: z.string().uuid(),
  slug: z.string().min(2).max(160).regex(/^[a-z0-9-]+$/),
  title: z.string().min(4).max(220),
  level: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  status: z.enum(['draft', 'under_review', 'published', 'archived']).default('draft'),
  reading_time_minutes: z.number().int().min(1).max(180).default(10),
  is_daily_feature: z.boolean().default(false),
  is_time_sensitive: z.boolean().default(false),
  jurisdiction: z.string().max(120).nullable().optional(),
  verification_status: z.enum(['editorial_pending', 'verified', 'historical']).default('editorial_pending'),
  change_summary: z.string().max(300).optional(),
  content: z.record(z.string(), z.unknown()),
  references: z
    .array(
      z.object({
        citation_text: z.string().min(3),
        source_title: z.string().min(2),
        source_url: z.string().url().optional().or(z.literal('')),
        publisher: z.string().optional(),
        source_type: z
          .enum(['academic', 'government', 'court', 'primary', 'book', 'institutional'])
          .default('academic'),
      })
    )
    .optional(),
});

export const adminBulkImportSchema = z.object({
  items: z
    .array(
      z.object({
        category_slug: z.string().min(1),
        subject_name: z.string().min(2),
        topic_name: z.string().min(2),
        summary: z.string().default(''),
        difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
      })
    )
    .min(1)
    .max(250),
});

export const moderationActionSchema = z.object({
  report_id: z.string().uuid().optional(),
  target_type: z.enum(['post', 'comment', 'question', 'answer', 'lesson', 'article']),
  target_id: z.string().uuid(),
  action: z.enum(['remove', 'restore', 'lock', 'unlock', 'pin', 'dismiss_report', 'resolve_report']),
  reason: z.string().min(3).max(500),
});

export const adminUserRoleSchema = z.object({
  user_id: z.string().uuid(),
  primary_role: z.enum(['member', 'moderator', 'editor', 'admin']),
});

export const adminAnnouncementSchema = z.object({
  title: z.string().min(3).max(180),
  body: z.string().min(5).max(2000),
  priority: z.enum(['info', 'important', 'urgent']).default('info'),
});
