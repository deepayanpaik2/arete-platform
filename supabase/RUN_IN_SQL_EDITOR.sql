-- ARETE Platform — Initial Relational Database Schema
-- Migration: 20261206000001_initial_schema.sql
-- Normalized PostgreSQL schema for Supabase

create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

-- ============================================================================
-- 1. UTILITY FUNCTIONS
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- 2. USER MANAGEMENT
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  avatar_url text,
  bio text default '',
  visibility text not null default 'public' check (visibility in ('public', 'members', 'private')),
  primary_role text not null default 'member' check (primary_role in ('member', 'moderator', 'editor', 'admin')),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  xp_points integer not null default 0 check (xp_points >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_profiles_username on public.profiles (username);
create index if not exists idx_profiles_role on public.profiles (primary_role);

create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  reduced_motion boolean not null default false,
  email_notifications boolean not null default true,
  daily_goal_minutes integer not null default 20 check (daily_goal_minutes between 5 and 480),
  default_difficulty text not null default 'beginner' check (default_difficulty in ('beginner', 'intermediate', 'advanced')),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('member', 'moderator', 'editor', 'admin')),
  granted_by uuid references public.profiles(id) on delete set null,
  granted_at timestamptz not null default timezone('utc', now()),
  unique (user_id, role)
);

create index if not exists idx_user_roles_user on public.user_roles (user_id);

create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  show_learning_stats boolean not null default true,
  show_community_activity boolean not null default true,
  allow_mentions boolean not null default true,
  language text not null default 'en',
  updated_at timestamptz not null default timezone('utc', now())
);

-- ============================================================================
-- 3. KNOWLEDGE SYSTEM
-- ============================================================================

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  slug text unique not null,
  name text not null,
  description text not null default '',
  domain_group text not null default 'core' check (domain_group in ('core', 'india', 'sports')),
  icon_name text not null default 'BookOpen',
  accent_color text not null default '#1B3B5A',
  sort_order integer not null default 0,
  is_featured boolean not null default false,
  search_vector tsvector,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_categories_slug on public.categories (slug);
create index if not exists idx_categories_domain on public.categories (domain_group, sort_order);
create index if not exists idx_categories_search on public.categories using gin (search_vector);

create table if not exists public.user_interests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, category_id)
);

create index if not exists idx_user_interests_user on public.user_interests (user_id);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  slug text unique not null,
  name text not null,
  description text not null default '',
  difficulty_overview text not null default 'Beginner to Advanced',
  sort_order integer not null default 0,
  search_vector tsvector,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (category_id, name)
);

create index if not exists idx_subjects_category on public.subjects (category_id, sort_order);
create index if not exists idx_subjects_slug on public.subjects (slug);
create index if not exists idx_subjects_search on public.subjects using gin (search_vector);

create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  slug text unique not null,
  name text not null,
  summary text not null default '',
  difficulty text not null default 'beginner' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  estimated_minutes integer not null default 15 check (estimated_minutes > 0),
  is_featured boolean not null default false,
  program_type text not null default 'general' check (
    program_type in ('general', 'india', 'india_state', 'india_ut', 'west_bengal', 'odisha', 'current_affairs', 'sports')
  ),
  jurisdiction text,
  metadata jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  search_vector tsvector,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (subject_id, name)
);

create index if not exists idx_topics_subject on public.topics (subject_id, sort_order);
create index if not exists idx_topics_slug on public.topics (slug);
create index if not exists idx_topics_program on public.topics (program_type, difficulty);
create index if not exists idx_topics_search on public.topics using gin (search_vector);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  slug text unique not null,
  title text not null,
  level text not null default 'beginner' check (level in ('beginner', 'intermediate', 'advanced')),
  status text not null default 'draft' check (status in ('draft', 'under_review', 'published', 'archived')),
  reading_time_minutes integer not null default 10 check (reading_time_minutes > 0),
  author_id uuid references public.profiles(id) on delete set null,
  editor_id uuid references public.profiles(id) on delete set null,
  -- 17-section structured lesson payload
  content jsonb not null default '{}'::jsonb,
  is_daily_feature boolean not null default false,
  is_time_sensitive boolean not null default false,
  original_published_at timestamptz,
  last_verified_at timestamptz,
  verification_status text not null default 'editorial_pending' check (verification_status in ('editorial_pending', 'verified', 'historical')),
  jurisdiction text,
  search_vector tsvector,
  published_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (topic_id, level)
);

create index if not exists idx_lessons_topic on public.lessons (topic_id, level);
create index if not exists idx_lessons_status on public.lessons (status, published_at desc);
create index if not exists idx_lessons_daily on public.lessons (is_daily_feature) where is_daily_feature = true;
create index if not exists idx_lessons_search on public.lessons using gin (search_vector);

create table if not exists public.learning_paths (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text not null default '',
  difficulty text not null default 'beginner' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  estimated_hours numeric(5,1) not null default 10,
  icon_name text not null default 'Compass',
  is_featured boolean not null default false,
  status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  created_by uuid references public.profiles(id) on delete set null,
  search_vector tsvector,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_learning_paths_slug on public.learning_paths (slug);
create index if not exists idx_learning_paths_search on public.learning_paths using gin (search_vector);

create table if not exists public.learning_path_topics (
  id uuid primary key default gen_random_uuid(),
  learning_path_id uuid not null references public.learning_paths(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  step_order integer not null default 0,
  is_required boolean not null default true,
  unique (learning_path_id, topic_id)
);

create index if not exists idx_lpt_path on public.learning_path_topics (learning_path_id, step_order);

create table if not exists public.lesson_resources (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  resource_type text not null check (resource_type in ('reading', 'video', 'primary_source', 'dataset')),
  title text not null,
  url text,
  author_or_channel text,
  description text default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_lesson_resources_lesson on public.lesson_resources (lesson_id, sort_order);

create table if not exists public.lesson_references (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  citation_text text not null,
  source_title text not null,
  source_url text,
  publisher text,
  published_year text,
  source_type text not null default 'academic' check (source_type in ('academic', 'government', 'court', 'primary', 'book', 'institutional')),
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_lesson_references_lesson on public.lesson_references (lesson_id, sort_order);

create table if not exists public.lesson_revisions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  version_number integer not null,
  editor_id uuid references public.profiles(id) on delete set null,
  change_summary text not null default '',
  snapshot jsonb not null,
  status text not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (lesson_id, version_number)
);

create index if not exists idx_lesson_revisions_lesson on public.lesson_revisions (lesson_id, version_number desc);

-- Verified Wikipedia-style Knowledge Articles (separate from community posts)
create table if not exists public.knowledge_articles (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid references public.topics(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  slug text unique not null,
  title text not null,
  summary text not null default '',
  body_sections jsonb not null default '[]'::jsonb,
  infobox jsonb not null default '{}'::jsonb,
  footnotes jsonb not null default '[]'::jsonb,
  related_article_slugs text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'under_review', 'published', 'archived')),
  author_id uuid references public.profiles(id) on delete set null,
  editor_id uuid references public.profiles(id) on delete set null,
  is_time_sensitive boolean not null default false,
  original_published_at timestamptz,
  last_verified_at timestamptz,
  jurisdiction text,
  temporal_status text not null default 'evergreen' check (temporal_status in ('evergreen', 'current', 'historical')),
  search_vector tsvector,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_knowledge_articles_slug on public.knowledge_articles (slug);
create index if not exists idx_knowledge_articles_status on public.knowledge_articles (status, updated_at desc);
create index if not exists idx_knowledge_articles_search on public.knowledge_articles using gin (search_vector);

create table if not exists public.article_revisions (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.knowledge_articles(id) on delete cascade,
  version_number integer not null,
  editor_id uuid references public.profiles(id) on delete set null,
  change_summary text not null default '',
  snapshot jsonb not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (article_id, version_number)
);

-- ============================================================================
-- 4. LEARNING PROGRESS & QUIZZES
-- ============================================================================

create table if not exists public.user_learning_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  progress_percent integer not null default 0 check (progress_percent between 0 and 100),
  last_section text default 'introduction',
  status text not null default 'in_progress' check (status in ('not_started', 'in_progress', 'completed')),
  last_viewed_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, lesson_id)
);

create index if not exists idx_ulp_user on public.user_learning_progress (user_id, last_viewed_at desc);

create table if not exists public.completed_lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default timezone('utc', now()),
  unique (user_id, lesson_id)
);

create index if not exists idx_completed_lessons_user on public.completed_lessons (user_id, completed_at desc);

create table if not exists public.lesson_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, lesson_id)
);

create index if not exists idx_lesson_bookmarks_user on public.lesson_bookmarks (user_id, created_at desc);

create table if not exists public.learning_streaks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  activity_date date not null default current_date,
  minutes_learned integer not null default 0 check (minutes_learned >= 0),
  lessons_completed integer not null default 0 check (lessons_completed >= 0),
  quizzes_passed integer not null default 0 check (quizzes_passed >= 0),
  unique (user_id, activity_date)
);

create index if not exists idx_learning_streaks_user on public.learning_streaks (user_id, activity_date desc);

create table if not exists public.learning_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  target_category_id uuid references public.categories(id) on delete set null,
  target_lessons integer not null default 5 check (target_lessons > 0),
  current_lessons integer not null default 0 check (current_lessons >= 0),
  target_date date,
  status text not null default 'active' check (status in ('active', 'completed', 'paused')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_learning_goals_user on public.learning_goals (user_id, status);

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references public.lessons(id) on delete cascade,
  topic_id uuid references public.topics(id) on delete cascade,
  title text not null,
  passing_score integer not null default 70 check (passing_score between 1 and 100),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_quizzes_lesson on public.quizzes (lesson_id);

create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  question_text text not null,
  explanation text not null default '',
  difficulty text not null default 'beginner' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  sort_order integer not null default 0
);

create index if not exists idx_quiz_questions_quiz on public.quiz_questions (quiz_id, sort_order);

create table if not exists public.quiz_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  option_text text not null,
  is_correct boolean not null default false,
  sort_order integer not null default 0
);

create index if not exists idx_quiz_options_question on public.quiz_options (question_id, sort_order);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  score integer not null check (score between 0 and 100),
  passed boolean not null,
  completed_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_quiz_attempts_user on public.quiz_attempts (user_id, completed_at desc);

create table if not exists public.quiz_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.quiz_attempts(id) on delete cascade,
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  selected_option_id uuid not null references public.quiz_options(id) on delete cascade,
  is_correct boolean not null
);

-- ============================================================================
-- 5. COMMUNITY (REDDIT-STYLE)
-- ============================================================================

create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  icon_name text not null default 'MessageSquare',
  banner_color text not null default '#1B3B5A',
  rules jsonb not null default '[]'::jsonb,
  member_count integer not null default 0 check (member_count >= 0),
  is_official boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_communities_slug on public.communities (slug);

create table if not exists public.community_members (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'moderator')),
  joined_at timestamptz not null default timezone('utc', now()),
  unique (community_id, user_id)
);

create index if not exists idx_community_members_user on public.community_members (user_id);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  post_type text not null default 'text' check (post_type in ('text', 'link')),
  body text default '',
  link_url text,
  upvotes_count integer not null default 0,
  downvotes_count integer not null default 0,
  score integer not null default 0,
  comments_count integer not null default 0,
  is_pinned boolean not null default false,
  is_locked boolean not null default false,
  status text not null default 'active' check (status in ('active', 'removed', 'flagged')),
  search_vector tsvector,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_posts_community on public.posts (community_id, created_at desc);
create index if not exists idx_posts_score on public.posts (score desc, created_at desc);
create index if not exists idx_posts_author on public.posts (author_id, created_at desc);
create index if not exists idx_posts_search on public.posts using gin (search_vector);

create table if not exists public.post_votes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  vote_value smallint not null check (vote_value in (-1, 1)),
  created_at timestamptz not null default timezone('utc', now()),
  unique (post_id, user_id)
);

create index if not exists idx_post_votes_post on public.post_votes (post_id);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  upvotes_count integer not null default 0,
  downvotes_count integer not null default 0,
  score integer not null default 0,
  status text not null default 'active' check (status in ('active', 'removed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_comments_post on public.comments (post_id, created_at asc);
create index if not exists idx_comments_parent on public.comments (parent_id);

create table if not exists public.comment_votes (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  vote_value smallint not null check (vote_value in (-1, 1)),
  created_at timestamptz not null default timezone('utc', now()),
  unique (comment_id, user_id)
);

create table if not exists public.post_bookmarks (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (post_id, user_id)
);

create table if not exists public.post_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  details text default '',
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'dismissed', 'actioned')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ============================================================================
-- 6. QUESTIONS & ANSWERS (QUORA-STYLE)
-- ============================================================================

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  title text not null,
  details text not null default '',
  accepted_answer_id uuid,
  followers_count integer not null default 0,
  answers_count integer not null default 0,
  status text not null default 'open' check (status in ('open', 'closed', 'removed')),
  search_vector tsvector,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_questions_category on public.questions (category_id, created_at desc);
create index if not exists idx_questions_search on public.questions using gin (search_vector);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  upvotes_count integer not null default 0,
  downvotes_count integer not null default 0,
  score integer not null default 0,
  is_accepted boolean not null default false,
  status text not null default 'active' check (status in ('active', 'removed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_answers_question on public.answers (question_id, is_accepted desc, score desc);

create table if not exists public.answer_votes (
  id uuid primary key default gen_random_uuid(),
  answer_id uuid not null references public.answers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  vote_value smallint not null check (vote_value in (-1, 1)),
  created_at timestamptz not null default timezone('utc', now()),
  unique (answer_id, user_id)
);

create table if not exists public.answer_comments (
  id uuid primary key default gen_random_uuid(),
  answer_id uuid not null references public.answers(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.question_followers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (question_id, user_id)
);

-- ============================================================================
-- 7. SOCIAL, NOTIFICATIONS, MODERATION & PLATFORM
-- ============================================================================

create table if not exists public.user_follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null check (type in ('reply', 'comment', 'upvote', 'answer', 'mention', 'discussion', 'announcement', 'moderation')),
  title text not null,
  body text not null default '',
  link_url text,
  is_read boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_notifications_recipient on public.notifications (recipient_id, is_read, created_at desc);

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('post', 'comment', 'question', 'answer', 'lesson', 'article')),
  target_id uuid not null,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  details text default '',
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'resolved', 'dismissed')),
  resolved_by uuid references public.profiles(id) on delete set null,
  resolution_note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_content_reports_status on public.content_reports (status, created_at desc);

create table if not exists public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null,
  target_id uuid not null,
  action text not null,
  reason text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  priority text not null default 'info' check (priority in ('info', 'important', 'urgent')),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  starts_at timestamptz not null default timezone('utc', now()),
  ends_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.featured_content (
  id uuid primary key default gen_random_uuid(),
  content_type text not null check (content_type in ('category', 'topic', 'lesson', 'learning_path', 'article')),
  content_id uuid not null,
  slot text not null default 'homepage',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  event_name text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_analytics_events_name on public.analytics_events (event_name, created_at desc);

-- ============================================================================
-- 8. UPDATED_AT TRIGGERS
-- ============================================================================

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'user_preferences', 'user_settings',
    'categories', 'subjects', 'topics', 'lessons', 'learning_paths', 'knowledge_articles',
    'user_learning_progress', 'learning_goals', 'quizzes',
    'communities', 'posts', 'comments', 'post_reports',
    'questions', 'answers', 'answer_comments',
    'content_reports', 'platform_settings'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I;', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at();', tbl, tbl);
  end loop;
end $$;
-- ARETE Platform — Row Level Security (RLS), Auth Profile Trigger & Realtime
-- Migration: 20261206000002_rls_and_realtime.sql

-- ============================================================================
-- 1. ROLE CHECK HELPERS (SECURITY DEFINER)
-- ============================================================================

create or replace function public.has_role(target_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and primary_role = target_role
  ) or exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = target_role
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role('admin');
$$;

create or replace function public.is_editor_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role('admin') or public.has_role('editor');
$$;

create or replace function public.is_moderator_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role('admin') or public.has_role('moderator');
$$;

-- ============================================================================
-- 2. AUTOMATIC PROFILE CREATION ON SIGN-UP
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  final_username text;
  display_name_val text;
  suffix int := 0;
begin
  display_name_val := coalesce(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name',
    split_part(coalesce(new.email, 'scholar'), '@', 1),
    'ARETE Scholar'
  );

  base_username := regexp_replace(
    lower(coalesce(new.raw_user_meta_data->>'preferred_username', split_part(coalesce(new.email, 'scholar'), '@', 1))),
    '[^a-z0-9_]', '_', 'g'
  );
  if length(base_username) < 3 then
    base_username := 'scholar_' || substr(new.id::text, 1, 6);
  end if;

  final_username := left(base_username, 24);
  while exists (select 1 from public.profiles where username = final_username) loop
    suffix := suffix + 1;
    final_username := left(base_username, 19) || '_' || suffix::text;
  end loop;

  insert into public.profiles (id, username, display_name, avatar_url)
  values (
    new.id,
    final_username,
    display_name_val,
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id) values (new.id) on conflict (user_id) do nothing;
  insert into public.user_settings (user_id) values (new.id) on conflict (user_id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'member') on conflict (user_id, role) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevent non-admins from elevating their own primary_role on profile update
create or replace function public.guard_profile_role_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.primary_role is distinct from old.primary_role and not public.is_admin() then
    raise exception 'Only administrators can change user roles';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role on public.profiles;
create trigger trg_guard_profile_role
  before update on public.profiles
  for each row execute function public.guard_profile_role_update();

-- ============================================================================
-- 3. ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_interests enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_settings enable row level security;
alter table public.categories enable row level security;
alter table public.subjects enable row level security;
alter table public.topics enable row level security;
alter table public.lessons enable row level security;
alter table public.learning_paths enable row level security;
alter table public.learning_path_topics enable row level security;
alter table public.lesson_resources enable row level security;
alter table public.lesson_references enable row level security;
alter table public.lesson_revisions enable row level security;
alter table public.knowledge_articles enable row level security;
alter table public.article_revisions enable row level security;
alter table public.user_learning_progress enable row level security;
alter table public.completed_lessons enable row level security;
alter table public.lesson_bookmarks enable row level security;
alter table public.learning_streaks enable row level security;
alter table public.learning_goals enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_options enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.posts enable row level security;
alter table public.post_votes enable row level security;
alter table public.comments enable row level security;
alter table public.comment_votes enable row level security;
alter table public.post_bookmarks enable row level security;
alter table public.post_reports enable row level security;
alter table public.questions enable row level security;
alter table public.answers enable row level security;
alter table public.answer_votes enable row level security;
alter table public.answer_comments enable row level security;
alter table public.question_followers enable row level security;
alter table public.user_follows enable row level security;
alter table public.user_blocks enable row level security;
alter table public.notifications enable row level security;
alter table public.content_reports enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.announcements enable row level security;
alter table public.platform_settings enable row level security;
alter table public.featured_content enable row level security;
alter table public.analytics_events enable row level security;

-- ============================================================================
-- 4. RLS POLICIES
-- ============================================================================

-- Profiles
create policy "Profiles readable according to visibility" on public.profiles
  for select using (
    visibility = 'public'
    or (visibility = 'members' and auth.uid() is not null)
    or id = auth.uid()
    or public.is_admin()
  );

create policy "Users can update own profile" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Preferences, Settings, Interests (private to owner)
create policy "Owner manages preferences" on public.user_preferences
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Owner manages settings" on public.user_settings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Interests readable if profile visible or owner" on public.user_interests
  for select using (
    user_id = auth.uid() or exists (
      select 1 from public.profiles p where p.id = user_id and (p.visibility = 'public' or (p.visibility = 'members' and auth.uid() is not null))
    )
  );
create policy "Owner manages interests" on public.user_interests
  for insert with check (user_id = auth.uid());
create policy "Owner deletes interests" on public.user_interests
  for delete using (user_id = auth.uid());

-- User roles (read own or admin; only admin writes)
create policy "Read own roles or admin" on public.user_roles
  for select using (user_id = auth.uid() or public.is_admin());
create policy "Only admin manages roles" on public.user_roles
  for all using (public.is_admin()) with check (public.is_admin());

-- Curriculum catalog (public read; editor/admin write)
create policy "Public read categories" on public.categories for select using (true);
create policy "Editor/Admin write categories" on public.categories
  for all using (public.is_editor_or_admin()) with check (public.is_editor_or_admin());

create policy "Public read subjects" on public.subjects for select using (true);
create policy "Editor/Admin write subjects" on public.subjects
  for all using (public.is_editor_or_admin()) with check (public.is_editor_or_admin());

create policy "Public read topics" on public.topics for select using (true);
create policy "Editor/Admin write topics" on public.topics
  for all using (public.is_editor_or_admin()) with check (public.is_editor_or_admin());

create policy "Public read published lessons or editor" on public.lessons
  for select using (status = 'published' or public.is_editor_or_admin());
create policy "Editor/Admin write lessons" on public.lessons
  for all using (public.is_editor_or_admin()) with check (public.is_editor_or_admin());

create policy "Public read published learning paths" on public.learning_paths
  for select using (status = 'published' or public.is_editor_or_admin());
create policy "Editor/Admin write learning paths" on public.learning_paths
  for all using (public.is_editor_or_admin()) with check (public.is_editor_or_admin());

create policy "Public read learning path topics" on public.learning_path_topics for select using (true);
create policy "Editor/Admin write learning path topics" on public.learning_path_topics
  for all using (public.is_editor_or_admin()) with check (public.is_editor_or_admin());

create policy "Public read lesson resources" on public.lesson_resources for select using (true);
create policy "Editor/Admin write lesson resources" on public.lesson_resources
  for all using (public.is_editor_or_admin()) with check (public.is_editor_or_admin());

create policy "Public read lesson references" on public.lesson_references for select using (true);
create policy "Editor/Admin write lesson references" on public.lesson_references
  for all using (public.is_editor_or_admin()) with check (public.is_editor_or_admin());

create policy "Public read lesson revisions" on public.lesson_revisions for select using (true);
create policy "Editor/Admin write lesson revisions" on public.lesson_revisions
  for insert with check (public.is_editor_or_admin());

-- Knowledge Articles (Wikipedia-style)
create policy "Public read published knowledge articles or editor" on public.knowledge_articles
  for select using (status = 'published' or public.is_editor_or_admin());
create policy "Editor/Admin write knowledge articles" on public.knowledge_articles
  for all using (public.is_editor_or_admin()) with check (public.is_editor_or_admin());

create policy "Public read article revisions" on public.article_revisions for select using (true);
create policy "Editor/Admin write article revisions" on public.article_revisions
  for insert with check (public.is_editor_or_admin());

-- Learning progress (strictly owner)
create policy "Owner manages learning progress" on public.user_learning_progress
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Owner manages completed lessons" on public.completed_lessons
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Owner manages bookmarks" on public.lesson_bookmarks
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Owner manages streaks" on public.learning_streaks
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Owner manages goals" on public.learning_goals
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Quizzes
create policy "Public read quizzes" on public.quizzes for select using (true);
create policy "Editor/Admin write quizzes" on public.quizzes
  for all using (public.is_editor_or_admin()) with check (public.is_editor_or_admin());
create policy "Public read quiz questions" on public.quiz_questions for select using (true);
create policy "Editor/Admin write quiz questions" on public.quiz_questions
  for all using (public.is_editor_or_admin()) with check (public.is_editor_or_admin());
create policy "Public read quiz options" on public.quiz_options for select using (true);
create policy "Editor/Admin write quiz options" on public.quiz_options
  for all using (public.is_editor_or_admin()) with check (public.is_editor_or_admin());
create policy "Owner reads/inserts quiz attempts" on public.quiz_attempts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Owner reads/inserts quiz answers" on public.quiz_answers
  for all using (
    exists (select 1 from public.quiz_attempts a where a.id = attempt_id and a.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.quiz_attempts a where a.id = attempt_id and a.user_id = auth.uid())
  );

-- Community
create policy "Public read communities" on public.communities for select using (true);
create policy "Admin manages communities" on public.communities
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read community memberships" on public.community_members for select using (true);
create policy "Users manage own membership" on public.community_members
  for insert with check (user_id = auth.uid() and role = 'member');
create policy "Users leave community" on public.community_members
  for delete using (user_id = auth.uid() or public.is_admin());

create policy "Read active posts or moderator" on public.posts
  for select using (status = 'active' or author_id = auth.uid() or public.is_moderator_or_admin());
create policy "Authenticated users create posts" on public.posts
  for insert with check (auth.uid() = author_id);
create policy "Author or moderator updates posts" on public.posts
  for update using (author_id = auth.uid() or public.is_moderator_or_admin())
  with check (author_id = auth.uid() or public.is_moderator_or_admin());
create policy "Author or admin deletes posts" on public.posts
  for delete using (author_id = auth.uid() or public.is_admin());

create policy "Public read post votes" on public.post_votes for select using (true);
create policy "Users manage own post votes" on public.post_votes
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Read active comments or moderator" on public.comments
  for select using (status = 'active' or author_id = auth.uid() or public.is_moderator_or_admin());
create policy "Authenticated users create comments" on public.comments
  for insert with check (auth.uid() = author_id);
create policy "Author or moderator updates comments" on public.comments
  for update using (author_id = auth.uid() or public.is_moderator_or_admin());

create policy "Public read comment votes" on public.comment_votes for select using (true);
create policy "Users manage own comment votes" on public.comment_votes
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Owner manages post bookmarks" on public.post_bookmarks
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Reporter or moderator reads post reports" on public.post_reports
  for select using (reporter_id = auth.uid() or public.is_moderator_or_admin());
create policy "Users file post reports" on public.post_reports
  for insert with check (reporter_id = auth.uid());
create policy "Moderator updates post reports" on public.post_reports
  for update using (public.is_moderator_or_admin());

-- Q&A
create policy "Read open questions or mod" on public.questions
  for select using (status <> 'removed' or author_id = auth.uid() or public.is_moderator_or_admin());
create policy "Authenticated users ask questions" on public.questions
  for insert with check (author_id = auth.uid());
create policy "Author or mod updates questions" on public.questions
  for update using (author_id = auth.uid() or public.is_moderator_or_admin());

create policy "Read active answers" on public.answers
  for select using (status = 'active' or author_id = auth.uid() or public.is_moderator_or_admin());
create policy "Authenticated users submit answers" on public.answers
  for insert with check (author_id = auth.uid());
create policy "Author, question author (accept), or mod updates answers" on public.answers
  for update using (
    author_id = auth.uid()
    or public.is_moderator_or_admin()
    or exists (select 1 from public.questions q where q.id = question_id and q.author_id = auth.uid())
  );

create policy "Public read answer votes" on public.answer_votes for select using (true);
create policy "Users manage own answer votes" on public.answer_votes
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "Public read answer comments" on public.answer_comments for select using (true);
create policy "Users create answer comments" on public.answer_comments
  for insert with check (author_id = auth.uid());

create policy "Public read question followers" on public.question_followers for select using (true);
create policy "Users manage own question follow" on public.question_followers
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Social & Notifications
create policy "Public read follows" on public.user_follows for select using (true);
create policy "Users manage own follows" on public.user_follows
  for all using (follower_id = auth.uid()) with check (follower_id = auth.uid());

create policy "Owner manages blocks" on public.user_blocks
  for all using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

create policy "Recipient reads and updates own notifications" on public.notifications
  for select using (recipient_id = auth.uid());
create policy "Recipient marks own notifications read" on public.notifications
  for update using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
create policy "Authenticated trigger notifications via API or system" on public.notifications
  for insert with check (auth.uid() is not null);

-- Reports, Moderation, Audit, Announcements, Platform
create policy "Reporter or mod reads content reports" on public.content_reports
  for select using (reporter_id = auth.uid() or public.is_moderator_or_admin());
create policy "Authenticated creates content reports" on public.content_reports
  for insert with check (reporter_id = auth.uid());
create policy "Moderator updates content reports" on public.content_reports
  for update using (public.is_moderator_or_admin());

create policy "Mod or admin reads moderation actions" on public.moderation_actions
  for select using (public.is_moderator_or_admin());
create policy "Mod or admin inserts moderation actions" on public.moderation_actions
  for insert with check (public.is_moderator_or_admin());

create policy "Admin reads audit logs" on public.audit_logs
  for select using (public.is_admin());
create policy "Server inserts audit logs" on public.audit_logs
  for insert with check (public.is_moderator_or_admin() or public.is_editor_or_admin());

create policy "Public read active announcements" on public.announcements
  for select using (is_active = true or public.is_admin());
create policy "Admin manages announcements" on public.announcements
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read platform settings" on public.platform_settings for select using (true);
create policy "Admin manages platform settings" on public.platform_settings
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Public read featured content" on public.featured_content for select using (true);
create policy "Admin manages featured content" on public.featured_content
  for all using (public.is_admin()) with check (public.is_admin());

create policy "Authenticated inserts analytics events" on public.analytics_events
  for insert with check (user_id is null or user_id = auth.uid());
create policy "Admin reads analytics events" on public.analytics_events
  for select using (public.is_admin());

-- ============================================================================
-- 5. SUPABASE REALTIME PUBLICATION
-- ============================================================================

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.posts;
    alter publication supabase_realtime add table public.comments;
    alter publication supabase_realtime add table public.notifications;
    alter publication supabase_realtime add table public.announcements;
    alter publication supabase_realtime add table public.answers;
    alter publication supabase_realtime add table public.user_learning_progress;
  end if;
exception
  when duplicate_object then null;
end $$;
-- ARETE Platform — Full-Text Search, Vote Aggregation & Counter Triggers
-- Migration: 20261206000003_search_and_functions.sql

-- ============================================================================
-- 1. SEARCH VECTOR TRIGGERS
-- ============================================================================

create or replace function public.update_category_tsv() returns trigger language plpgsql as $$
begin
  new.search_vector := setweight(to_tsvector('english', coalesce(new.name, '')), 'A') ||
                       setweight(to_tsvector('english', coalesce(new.description, '')), 'B');
  return new;
end; $$;

create trigger trg_categories_tsv before insert or update on public.categories
for each row execute function public.update_category_tsv();

create or replace function public.update_subject_tsv() returns trigger language plpgsql as $$
begin
  new.search_vector := setweight(to_tsvector('english', coalesce(new.name, '')), 'A') ||
                       setweight(to_tsvector('english', coalesce(new.description, '')), 'B');
  return new;
end; $$;

create trigger trg_subjects_tsv before insert or update on public.subjects
for each row execute function public.update_subject_tsv();

create or replace function public.update_topic_tsv() returns trigger language plpgsql as $$
begin
  new.search_vector := setweight(to_tsvector('english', coalesce(new.name, '')), 'A') ||
                       setweight(to_tsvector('english', coalesce(new.summary, '')), 'B') ||
                       setweight(to_tsvector('english', coalesce(new.jurisdiction, '')), 'C');
  return new;
end; $$;

create trigger trg_topics_tsv before insert or update on public.topics
for each row execute function public.update_topic_tsv();

create or replace function public.update_lesson_tsv() returns trigger language plpgsql as $$
begin
  new.search_vector := setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
                       setweight(to_tsvector('english', coalesce(new.content->>'introduction', '')), 'B') ||
                       setweight(to_tsvector('english', coalesce(new.content->>'simple_explanation', '')), 'C');
  return new;
end; $$;

create trigger trg_lessons_tsv before insert or update on public.lessons
for each row execute function public.update_lesson_tsv();

create or replace function public.update_article_tsv() returns trigger language plpgsql as $$
begin
  new.search_vector := setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
                       setweight(to_tsvector('english', coalesce(new.summary, '')), 'B');
  return new;
end; $$;

create trigger trg_articles_tsv before insert or update on public.knowledge_articles
for each row execute function public.update_article_tsv();

create or replace function public.update_post_tsv() returns trigger language plpgsql as $$
begin
  new.search_vector := setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
                       setweight(to_tsvector('english', coalesce(new.body, '')), 'B');
  return new;
end; $$;

create trigger trg_posts_tsv before insert or update on public.posts
for each row execute function public.update_post_tsv();

create or replace function public.update_question_tsv() returns trigger language plpgsql as $$
begin
  new.search_vector := setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
                       setweight(to_tsvector('english', coalesce(new.details, '')), 'B');
  return new;
end; $$;

create trigger trg_questions_tsv before insert or update on public.questions
for each row execute function public.update_question_tsv();

-- ============================================================================
-- 2. VOTE & COUNTER AGGREGATION TRIGGERS
-- ============================================================================

create or replace function public.sync_post_vote_counts() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  target_post_id uuid;
begin
  target_post_id := coalesce(new.post_id, old.post_id);
  update public.posts set
    upvotes_count = (select count(*) from public.post_votes where post_id = target_post_id and vote_value = 1),
    downvotes_count = (select count(*) from public.post_votes where post_id = target_post_id and vote_value = -1),
    score = coalesce((select sum(vote_value) from public.post_votes where post_id = target_post_id), 0)
  where id = target_post_id;
  return null;
end; $$;

create trigger trg_post_votes_sync after insert or update or delete on public.post_votes
for each row execute function public.sync_post_vote_counts();

create or replace function public.sync_comment_vote_counts() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  target_comment_id uuid;
begin
  target_comment_id := coalesce(new.comment_id, old.comment_id);
  update public.comments set
    upvotes_count = (select count(*) from public.comment_votes where comment_id = target_comment_id and vote_value = 1),
    downvotes_count = (select count(*) from public.comment_votes where comment_id = target_comment_id and vote_value = -1),
    score = coalesce((select sum(vote_value) from public.comment_votes where comment_id = target_comment_id), 0)
  where id = target_comment_id;
  return null;
end; $$;

create trigger trg_comment_votes_sync after insert or update or delete on public.comment_votes
for each row execute function public.sync_comment_vote_counts();

create or replace function public.sync_post_comment_count() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  target_post_id uuid;
begin
  target_post_id := coalesce(new.post_id, old.post_id);
  update public.posts set
    comments_count = (select count(*) from public.comments where post_id = target_post_id and status = 'active')
  where id = target_post_id;
  return null;
end; $$;

create trigger trg_comments_count_sync after insert or update or delete on public.comments
for each row execute function public.sync_post_comment_count();

create or replace function public.sync_answer_vote_counts() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  target_answer_id uuid;
begin
  target_answer_id := coalesce(new.answer_id, old.answer_id);
  update public.answers set
    upvotes_count = (select count(*) from public.answer_votes where answer_id = target_answer_id and vote_value = 1),
    downvotes_count = (select count(*) from public.answer_votes where answer_id = target_answer_id and vote_value = -1),
    score = coalesce((select sum(vote_value) from public.answer_votes where answer_id = target_answer_id), 0)
  where id = target_answer_id;
  return null;
end; $$;

create trigger trg_answer_votes_sync after insert or update or delete on public.answer_votes
for each row execute function public.sync_answer_vote_counts();

create or replace function public.sync_question_counts() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  target_question_id uuid;
begin
  target_question_id := coalesce(new.question_id, old.question_id);
  update public.questions set
    answers_count = (select count(*) from public.answers where question_id = target_question_id and status = 'active')
  where id = target_question_id;
  return null;
end; $$;

create trigger trg_answers_count_sync after insert or update or delete on public.answers
for each row execute function public.sync_question_counts();

create or replace function public.sync_community_member_count() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  target_comm_id uuid;
begin
  target_comm_id := coalesce(new.community_id, old.community_id);
  update public.communities set
    member_count = (select count(*) from public.community_members where community_id = target_comm_id)
  where id = target_comm_id;
  return null;
end; $$;

create trigger trg_community_members_sync after insert or delete on public.community_members
for each row execute function public.sync_community_member_count();

-- ============================================================================
-- 3. GLOBAL FULL-TEXT SEARCH RPC
-- ============================================================================

create or replace function public.global_search(
  search_query text,
  entity_filter text default 'all',
  page_limit integer default 20,
  page_offset integer default 0
)
returns table (
  entity_type text,
  entity_id uuid,
  slug text,
  title text,
  snippet text,
  rank real,
  meta jsonb
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  ts_q tsquery;
begin
  if trim(coalesce(search_query, '')) = '' then
    return;
  end if;

  ts_q := plainto_tsquery('english', search_query);

  return query
  with combined as (
    select 'category'::text as entity_type, c.id as entity_id, c.slug, c.name as title, c.description as snippet,
           ts_rank(c.search_vector, ts_q) as rank,
           jsonb_build_object('code', c.code, 'domain_group', c.domain_group) as meta
    from public.categories c
    where (entity_filter in ('all', 'category'))
      and (c.search_vector @@ ts_q or c.name ilike '%' || search_query || '%')

    union all

    select 'subject'::text, s.id, s.slug, s.name, s.description,
           ts_rank(s.search_vector, ts_q),
           jsonb_build_object('category_id', s.category_id)
    from public.subjects s
    where (entity_filter in ('all', 'subject'))
      and (s.search_vector @@ ts_q or s.name ilike '%' || search_query || '%')

    union all

    select 'topic'::text, t.id, t.slug, t.name, t.summary,
           ts_rank(t.search_vector, ts_q),
           jsonb_build_object('difficulty', t.difficulty, 'program_type', t.program_type)
    from public.topics t
    where (entity_filter in ('all', 'topic'))
      and (t.search_vector @@ ts_q or t.name ilike '%' || search_query || '%')

    union all

    select 'lesson'::text, l.id, l.slug, l.title, coalesce(l.content->>'introduction', ''),
           ts_rank(l.search_vector, ts_q),
           jsonb_build_object('level', l.level, 'reading_time_minutes', l.reading_time_minutes)
    from public.lessons l
    where l.status = 'published'
      and (entity_filter in ('all', 'lesson'))
      and (l.search_vector @@ ts_q or l.title ilike '%' || search_query || '%')

    union all

    select 'article'::text, a.id, a.slug, a.title, a.summary,
           ts_rank(a.search_vector, ts_q),
           jsonb_build_object('temporal_status', a.temporal_status, 'jurisdiction', a.jurisdiction)
    from public.knowledge_articles a
    where a.status = 'published'
      and (entity_filter in ('all', 'article'))
      and (a.search_vector @@ ts_q or a.title ilike '%' || search_query || '%')

    union all

    select 'post'::text, p.id, p.id::text, p.title, left(coalesce(p.body, ''), 180),
           ts_rank(p.search_vector, ts_q),
           jsonb_build_object('community_id', p.community_id, 'score', p.score)
    from public.posts p
    where p.status = 'active'
      and (entity_filter in ('all', 'post'))
      and (p.search_vector @@ ts_q or p.title ilike '%' || search_query || '%')

    union all

    select 'question'::text, q.id, q.id::text, q.title, left(q.details, 180),
           ts_rank(q.search_vector, ts_q),
           jsonb_build_object('answers_count', q.answers_count)
    from public.questions q
    where q.status <> 'removed'
      and (entity_filter in ('all', 'question'))
      and (q.search_vector @@ ts_q or q.title ilike '%' || search_query || '%')

    union all

    select 'learning_path'::text, lp.id, lp.slug, lp.title, lp.description,
           0.5::real,
           jsonb_build_object('difficulty', lp.difficulty, 'estimated_hours', lp.estimated_hours)
    from public.learning_paths lp
    where lp.status = 'published'
      and (entity_filter in ('all', 'learning_path'))
      and (lp.title ilike '%' || search_query || '%' or lp.description ilike '%' || search_query || '%')

    union all

    select 'user'::text, pr.id, pr.username, pr.display_name, coalesce(pr.bio, ''),
           0.4::real,
           jsonb_build_object('username', pr.username, 'primary_role', pr.primary_role)
    from public.profiles pr
    where pr.visibility = 'public'
      and (entity_filter in ('all', 'user'))
      and (pr.username ilike '%' || search_query || '%' or pr.display_name ilike '%' || search_query || '%')
  )
  select * from combined
  order by rank desc, title asc
  limit page_limit offset page_offset;
end;
$$;
