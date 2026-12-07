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
