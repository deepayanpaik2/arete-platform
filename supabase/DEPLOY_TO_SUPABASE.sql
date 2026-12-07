-- =============================================================================
-- ARETE COMPLETE DATABASE RESET + PHASE 4 + PHASE 6 DEPLOYMENT SCRIPT
-- Paste and run ONCE in Supabase Dashboard -> SQL Editor.
-- Safe for existing auth.users: resets ONLY public schema, then rebuilds all
-- 58 Phase-4 tables, RLS policies, search/API RPCs, curriculum seed (41 cats,
-- 397 subjects, 327 topics), editorial lessons/articles/quizzes/paths/media,
-- and restores profiles + admin roles for existing auth.users.
-- =============================================================================

drop trigger if exists on_auth_user_created on auth.users;
drop schema if exists public cascade;
create schema public;
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on schema public to postgres, service_role;
alter default privileges in schema public grant all on tables to postgres, anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to postgres, anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to postgres, anon, authenticated, service_role;


-- >>> MIGRATION: 0001_foundation.sql
-- 0001 Foundation: extensions and enumerated types.
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists citext with schema extensions;

create type public.app_role          as enum ('admin','editor');
create type public.content_status    as enum ('draft','under_review','published','archived');
create type public.review_status     as enum ('unreviewed','in_review','verified');
create type public.difficulty_level  as enum ('beginner','intermediate','advanced');
create type public.profile_visibility as enum ('public','members','private');
create type public.member_role       as enum ('member','moderator','owner');
create type public.moderation_state  as enum ('visible','removed');
create type public.report_status     as enum ('open','reviewing','actioned','dismissed');

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;


-- >>> MIGRATION: 0002_users.sql
-- 0002 Users: profiles, roles, preferences, settings, helper functions.
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  username     extensions.citext not null unique check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text check (char_length(display_name) <= 60),
  bio          text check (char_length(bio) <= 500),
  avatar_url   text,
  visibility   public.profile_visibility not null default 'public',
  plan         text not null default 'free' check (plan in ('free','pro')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Roles live ONLY here. Never on profiles, never from client-supplied data.
create table public.user_roles (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  role       public.app_role not null,
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
create index user_roles_user_idx on public.user_roles(user_id);

create table public.user_preferences (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  theme          text not null default 'system' check (theme in ('system','light','dark')),
  reduced_motion boolean not null default false,
  daily_topic    boolean not null default true,
  tts_voice      text,
  tts_rate       numeric(3,2) not null default 1.0 check (tts_rate between 0.5 and 2.0),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.user_settings (
  user_id               uuid primary key references public.profiles(id) on delete cascade,
  locale                text not null default 'en-IN',
  timezone              text not null default 'Asia/Kolkata',
  email_notifications   boolean not null default true,
  notify_replies        boolean not null default true,
  notify_votes          boolean not null default false,
  notify_announcements  boolean not null default true,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- Role helpers. SECURITY DEFINER so RLS policies can call them without recursion.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
$$;
create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role in ('admin','editor'))
$$;

-- Public-safe identity card used in threads, regardless of profile visibility.
create view public.profile_cards with (security_invoker = false) as
  select id, username, display_name, avatar_url from public.profiles;
grant select on public.profile_cards to anon, authenticated;

-- Every new auth user gets a profile and default rows.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare uname text;
begin
  loop
    uname := 'user_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
    exit when not exists (select 1 from public.profiles where username = uname);
  end loop;
  insert into public.profiles (id, username, display_name, avatar_url)
  values (new.id, uname,
          left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), 60),
          coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'));
  insert into public.user_preferences (user_id) values (new.id);
  insert into public.user_settings (user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();


-- >>> MIGRATION: 0003_knowledge.sql
-- 0003 Knowledge system: Category > Subject > Topic > Lesson > Resources.
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null,
  description text,
  icon        text,
  position    int  not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index categories_name_uniq on public.categories (lower(name));

create table public.subjects (
  id          uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null,
  description text,
  position    int  not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index subjects_name_uniq on public.subjects (lower(name));
create index subjects_category_idx on public.subjects (category_id, position);
create index subjects_name_trgm on public.subjects using gin (name extensions.gin_trgm_ops);

-- Extra listings: a subject has ONE canonical category but can appear in others.
create table public.subject_categories (
  subject_id  uuid not null references public.subjects(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  primary key (subject_id, category_id)
);

create table public.topics (
  id         uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete restrict,
  slug       text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title      text not null,
  summary    text,
  difficulty public.difficulty_level not null default 'beginner',
  position   int not null default 0,
  status     public.content_status not null default 'draft',
  fts        tsvector generated always as (
               setweight(to_tsvector('english', coalesce(title,'')), 'A') ||
               setweight(to_tsvector('english', coalesce(summary,'')), 'B')) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subject_id, slug)
);
create unique index topics_title_uniq on public.topics (subject_id, lower(title));
create index topics_fts_idx on public.topics using gin (fts);
create index topics_title_trgm on public.topics using gin (title extensions.gin_trgm_ops);
create index topics_subject_idx on public.topics (subject_id, position);

create table public.related_topics (
  topic_id         uuid not null references public.topics(id) on delete cascade,
  related_topic_id uuid not null references public.topics(id) on delete cascade,
  primary key (topic_id, related_topic_id),
  check (topic_id <> related_topic_id)
);

create table public.topic_media (
  id         uuid primary key default gen_random_uuid(),
  topic_id   uuid not null references public.topics(id) on delete cascade,
  kind       text not null check (kind in ('video','channel','movie','documentary','book','podcast','other')),
  title      text not null,
  url        text check (url ~* '^https?://'),
  creator    text,
  note       text,
  position   int not null default 0,
  added_by   uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index topic_media_topic_idx on public.topic_media (topic_id, position);

create table public.lessons (
  id                  uuid primary key default gen_random_uuid(),
  topic_id            uuid not null references public.topics(id) on delete restrict,
  slug                text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title               text not null,
  summary             text,
  difficulty          public.difficulty_level not null default 'beginner',
  -- Structured sections (intro, what_is_this, why_it_matters, simple, detailed, examples, ...)
  body                jsonb not null default '{}'::jsonb check (jsonb_typeof(body) = 'object'),
  search_text         text,
  status              public.content_status not null default 'draft',
  review_status       public.review_status  not null default 'unreviewed',
  ai_assisted         boolean not null default false,
  author_id           uuid references public.profiles(id) on delete set null,
  editor_id           uuid references public.profiles(id) on delete set null,
  reading_minutes     int check (reading_minutes between 1 and 240),
  jurisdiction        text,
  is_time_sensitive   boolean not null default false,
  original_published_on date,
  last_verified_on    date,
  version             int not null default 1,
  published_at        timestamptz,
  fts                 tsvector generated always as (
                        setweight(to_tsvector('english', coalesce(title,'')), 'A') ||
                        setweight(to_tsvector('english', coalesce(summary,'')), 'B') ||
                        setweight(to_tsvector('english', coalesce(search_text,'')), 'C')) stored,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (topic_id, slug)
);
create index lessons_fts_idx on public.lessons using gin (fts);
create index lessons_topic_idx on public.lessons (topic_id, status);
create index lessons_status_pub_idx on public.lessons (status, published_at desc);

create table public.lesson_revisions (
  id          uuid primary key default gen_random_uuid(),
  lesson_id   uuid not null references public.lessons(id) on delete cascade,
  version     int not null,
  title       text not null,
  body        jsonb not null,
  edited_by   uuid references public.profiles(id) on delete set null,
  change_note text,
  created_at  timestamptz not null default now(),
  unique (lesson_id, version)
);

create table public.lesson_resources (
  id         uuid primary key default gen_random_uuid(),
  lesson_id  uuid not null references public.lessons(id) on delete cascade,
  kind       text not null check (kind in ('further_reading','video','book','image','tool','other')),
  title      text not null,
  url        text check (url ~* '^https?://'),
  creator    text,
  position   int not null default 0,
  created_at timestamptz not null default now()
);
create index lesson_resources_lesson_idx on public.lesson_resources (lesson_id, position);

create table public.lesson_references (
  id          uuid primary key default gen_random_uuid(),
  lesson_id   uuid not null references public.lessons(id) on delete cascade,
  citation    text not null,
  url         text check (url ~* '^https?://'),
  source_type text not null default 'other'
              check (source_type in ('official','academic','primary','reputable','other')),
  accessed_on date,
  position    int not null default 0,
  created_at  timestamptz not null default now()
);
create index lesson_references_lesson_idx on public.lesson_references (lesson_id, position);

-- Versioning: snapshot the previous state whenever title or body changes.
create or replace function public.lessons_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (new.body is distinct from old.body or new.title is distinct from old.title) then
    insert into public.lesson_revisions (lesson_id, version, title, body, edited_by)
    values (old.id, old.version, old.title, old.body, auth.uid())
    on conflict do nothing;
    new.version := old.version + 1;
  end if;
  -- Only admins may mark content verified (trusted server roles with no JWT are allowed).
  if new.review_status = 'verified'
     and (tg_op = 'INSERT' or old.review_status is distinct from 'verified')
     and auth.uid() is not null and not public.is_admin() then
    raise exception 'only an administrator can mark a lesson verified';
  end if;
  if new.ai_assisted and new.review_status = 'verified' and tg_op = 'INSERT' then
    raise exception 'AI-assisted content cannot be created as verified';
  end if;
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    if tg_op = 'INSERT' or not exists (select 1 from public.lesson_references where lesson_id = new.id) then
      raise exception 'a lesson needs at least one reference before it can be published';
    end if;
    new.published_at := coalesce(new.published_at, now());
  end if;
  return new;
end $$;
create trigger lessons_before_write before insert or update on public.lessons
  for each row execute function public.lessons_before_write();

-- Learning paths
create table public.learning_paths (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title       text not null,
  description text,
  difficulty  public.difficulty_level not null default 'beginner',
  status      public.content_status not null default 'draft',
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create table public.learning_path_topics (
  path_id  uuid not null references public.learning_paths(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  position int not null,
  primary key (path_id, topic_id)
);
create index learning_path_topics_pos_idx on public.learning_path_topics (path_id, position);

-- Verified, Wikipedia-style articles (kept separate from community posts).
create table public.articles (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title         text not null,
  summary       text,
  body          jsonb not null default '{}'::jsonb check (jsonb_typeof(body) = 'object'),
  search_text   text,
  topic_id      uuid references public.topics(id) on delete set null,
  status        public.content_status not null default 'draft',
  review_status public.review_status  not null default 'unreviewed',
  author_id     uuid references public.profiles(id) on delete set null,
  editor_id     uuid references public.profiles(id) on delete set null,
  version       int not null default 1,
  published_at  timestamptz,
  last_verified_on date,
  fts           tsvector generated always as (
                  setweight(to_tsvector('english', coalesce(title,'')), 'A') ||
                  setweight(to_tsvector('english', coalesce(summary,'')), 'B') ||
                  setweight(to_tsvector('english', coalesce(search_text,'')), 'C')) stored,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index articles_fts_idx on public.articles using gin (fts);
create index articles_status_idx on public.articles (status, published_at desc);

create table public.article_revisions (
  id          uuid primary key default gen_random_uuid(),
  article_id  uuid not null references public.articles(id) on delete cascade,
  version     int not null,
  title       text not null,
  body        jsonb not null,
  edited_by   uuid references public.profiles(id) on delete set null,
  change_note text,
  created_at  timestamptz not null default now(),
  unique (article_id, version)
);
create table public.article_references (
  id         uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete cascade,
  citation   text not null,
  url        text check (url ~* '^https?://'),
  position   int not null default 0
);
create index article_references_idx on public.article_references (article_id, position);

create or replace function public.articles_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (new.body is distinct from old.body or new.title is distinct from old.title) then
    insert into public.article_revisions (article_id, version, title, body, edited_by)
    values (old.id, old.version, old.title, old.body, auth.uid()) on conflict do nothing;
    new.version := old.version + 1;
  end if;
  if new.review_status = 'verified'
     and (tg_op = 'INSERT' or old.review_status is distinct from 'verified')
     and auth.uid() is not null and not public.is_admin() then
    raise exception 'only an administrator can mark an article verified';
  end if;
  if new.status = 'published' then new.published_at := coalesce(new.published_at, now()); end if;
  return new;
end $$;
create trigger articles_before_write before insert or update on public.articles
  for each row execute function public.articles_before_write();

-- Date-aware current affairs. Time-sensitive facts carry dates, jurisdiction and sources.
create table public.current_affairs_items (
  id               uuid primary key default gen_random_uuid(),
  title            text not null,
  summary          text not null,
  body             text,
  jurisdiction     text not null default 'India',
  published_on     date not null,
  last_verified_on date,
  temporal_status  text not null default 'current' check (temporal_status in ('current','historical')),
  sources          jsonb not null default '[]'::jsonb check (jsonb_typeof(sources) = 'array'),
  status           public.content_status not null default 'draft',
  created_by       uuid references public.profiles(id) on delete set null,
  fts              tsvector generated always as (
                     setweight(to_tsvector('english', coalesce(title,'')), 'A') ||
                     setweight(to_tsvector('english', coalesce(summary,'')), 'B')) stored,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (status <> 'published' or (last_verified_on is not null and jsonb_array_length(sources) > 0))
);
create index current_affairs_pub_idx on public.current_affairs_items (status, published_on desc);
create index current_affairs_fts_idx on public.current_affairs_items using gin (fts);

-- Optional ingestion: feeds only ever create review-queue items, never published content.
create table public.source_feeds (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  url             text not null unique check (url ~* '^https?://'),
  is_active       boolean not null default true,
  last_fetched_at timestamptz,
  created_at      timestamptz not null default now()
);
create table public.feed_items (
  id           uuid primary key default gen_random_uuid(),
  feed_id      uuid not null references public.source_feeds(id) on delete cascade,
  guid         text not null,
  title        text not null,
  url          text,
  summary      text,
  published_at timestamptz,
  state        text not null default 'new' check (state in ('new','used','dismissed')),
  created_at   timestamptz not null default now(),
  unique (feed_id, guid)
);
create index feed_items_state_idx on public.feed_items (state, published_at desc);

create table public.daily_topics (
  day      date primary key,
  topic_id uuid not null references public.topics(id) on delete cascade
);

create table public.curriculum_import_jobs (
  id         uuid primary key default gen_random_uuid(),
  created_by uuid references public.profiles(id) on delete set null,
  format     text not null check (format in ('csv','json')),
  dry_run    boolean not null default true,
  status     text not null default 'pending' check (status in ('pending','validated','applied','failed')),
  report     jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);


-- >>> MIGRATION: 0004_learning.sql
-- 0004 Learning: interests, progress, bookmarks, streaks, goals, quizzes.
create table public.user_interests (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, category_id)
);

create table public.user_learning_progress (
  user_id        uuid not null references public.profiles(id) on delete cascade,
  lesson_id      uuid not null references public.lessons(id) on delete cascade,
  status         text not null default 'in_progress' check (status in ('in_progress','completed')),
  progress_pct   int  not null default 0 check (progress_pct between 0 and 100),
  last_viewed_at timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index ulp_user_recent_idx on public.user_learning_progress (user_id, last_viewed_at desc);

create table public.completed_lessons (
  user_id      uuid not null references public.profiles(id) on delete cascade,
  lesson_id    uuid not null references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index completed_lessons_user_idx on public.completed_lessons (user_id, completed_at desc);

create table public.lesson_bookmarks (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  lesson_id  uuid not null references public.lessons(id) on delete cascade,
  note       text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table public.learning_streaks (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  current_streak int  not null default 0,
  longest_streak int  not null default 0,
  last_active_on date,
  updated_at     timestamptz not null default now()
);

create table public.learning_goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 120),
  target_type  text not null default 'lessons' check (target_type in ('lessons','minutes','days')),
  target_count int  not null default 1 check (target_count > 0),
  due_on       date,
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index learning_goals_user_idx on public.learning_goals (user_id);

-- Streak maintenance (internal; not callable by clients).
create or replace function public.touch_streak(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare tz text; today date; s public.learning_streaks%rowtype;
begin
  select coalesce((select timezone from public.user_settings where user_id = p_user), 'UTC') into tz;
  today := (now() at time zone tz)::date;
  insert into public.learning_streaks (user_id) values (p_user) on conflict do nothing;
  select * into s from public.learning_streaks where user_id = p_user for update;
  if s.last_active_on = today then return; end if;
  if s.last_active_on = today - 1 then s.current_streak := s.current_streak + 1;
  else s.current_streak := 1; end if;
  update public.learning_streaks
     set current_streak = s.current_streak,
         longest_streak = greatest(longest_streak, s.current_streak),
         last_active_on = today, updated_at = now()
   where user_id = p_user;
end $$;
revoke execute on function public.touch_streak(uuid) from public, anon, authenticated;

create or replace function public.on_progress_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'completed' then
    insert into public.completed_lessons (user_id, lesson_id) values (new.user_id, new.lesson_id)
    on conflict do nothing;
    new.progress_pct := 100;
  end if;
  perform public.touch_streak(new.user_id);
  return new;
end $$;
create trigger on_progress_write before insert or update on public.user_learning_progress
  for each row execute function public.on_progress_write();

-- Quizzes. Correct answers are never readable by clients; grading is server-side.
create table public.quizzes (
  id         uuid primary key default gen_random_uuid(),
  lesson_id  uuid not null references public.lessons(id) on delete cascade,
  title      text not null,
  pass_mark  int not null default 70 check (pass_mark between 0 and 100),
  status     public.content_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index quizzes_lesson_idx on public.quizzes (lesson_id);

create table public.quiz_questions (
  id          uuid primary key default gen_random_uuid(),
  quiz_id     uuid not null references public.quizzes(id) on delete cascade,
  prompt      text not null,
  explanation text,
  position    int not null default 0
);
create index quiz_questions_quiz_idx on public.quiz_questions (quiz_id, position);

create table public.quiz_options (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  option_text text not null,
  is_correct  boolean not null default false,
  position    int not null default 0
);
create index quiz_options_question_idx on public.quiz_options (question_id, position);
create unique index quiz_options_one_correct on public.quiz_options (question_id) where is_correct;

create table public.quiz_attempts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  quiz_id    uuid not null references public.quizzes(id) on delete cascade,
  score      int not null,
  max_score  int not null,
  passed     boolean not null,
  created_at timestamptz not null default now()
);
create index quiz_attempts_user_idx on public.quiz_attempts (user_id, created_at desc);

create table public.quiz_answers (
  attempt_id  uuid not null references public.quiz_attempts(id) on delete cascade,
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  option_id   uuid references public.quiz_options(id) on delete set null,
  is_correct  boolean not null,
  primary key (attempt_id, question_id)
);

-- Atomic server-side grading. answers: [{"question_id": "...", "option_id": "..."}]
create or replace function public.submit_quiz_attempt(p_quiz uuid, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); q public.quizzes%rowtype; attempt uuid;
  total int := 0; got int := 0; rec record; chosen uuid; ok boolean; review jsonb := '[]'::jsonb;
begin
  if uid is null then raise exception 'authentication required'; end if;
  select qz.* into q from public.quizzes qz
    join public.lessons l on l.id = qz.lesson_id
   where qz.id = p_quiz and qz.status = 'published' and l.status = 'published';
  if not found then raise exception 'quiz not available'; end if;
  if jsonb_typeof(p_answers) <> 'array' then raise exception 'answers must be an array'; end if;
  select count(*) into total from public.quiz_questions where quiz_id = p_quiz;
  if total = 0 then raise exception 'quiz has no questions'; end if;
  insert into public.quiz_attempts (user_id, quiz_id, score, max_score, passed)
  values (uid, p_quiz, 0, total, false) returning id into attempt;
  for rec in select * from public.quiz_questions where quiz_id = p_quiz order by position loop
    select (a->>'option_id')::uuid into chosen
      from jsonb_array_elements(p_answers) a where (a->>'question_id')::uuid = rec.id limit 1;
    select coalesce((select o.is_correct from public.quiz_options o
                      where o.id = chosen and o.question_id = rec.id), false) into ok;
    if ok then got := got + 1; end if;
    insert into public.quiz_answers (attempt_id, question_id, option_id, is_correct)
    values (attempt, rec.id,
            (select o.id from public.quiz_options o where o.id = chosen and o.question_id = rec.id), ok);
    review := review || jsonb_build_object(
      'question_id', rec.id, 'correct', ok, 'explanation', rec.explanation,
      'correct_option_id', (select o.id from public.quiz_options o where o.question_id = rec.id and o.is_correct));
  end loop;
  update public.quiz_attempts
     set score = got, passed = (got * 100 / total) >= q.pass_mark where id = attempt;
  perform public.touch_streak(uid);
  return jsonb_build_object('attempt_id', attempt, 'score', got, 'max_score', total,
                            'passed', (got * 100 / total) >= q.pass_mark, 'review', review);
end $$;


-- >>> MIGRATION: 0005_community.sql
-- 0005 Community, Q&A, social, moderation.
create table public.communities (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null,
  description text,
  is_official boolean not null default false,
  status      text not null default 'active' check (status in ('active','archived')),
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index communities_name_uniq on public.communities (lower(name));

create table public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  role         public.member_role not null default 'member',
  joined_at    timestamptz not null default now(),
  primary key (community_id, user_id)
);
create index community_members_user_idx on public.community_members (user_id);

create or replace function public.is_community_mod(p_community uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.community_members
     where community_id = p_community and user_id = auth.uid() and role in ('moderator','owner'))
$$;
create or replace function public.is_community_member(p_community uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.community_members
                  where community_id = p_community and user_id = auth.uid())
$$;

create or replace function public.on_community_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null then
    insert into public.community_members (community_id, user_id, role)
    values (new.id, new.created_by, 'owner') on conflict do nothing;
  end if;
  return new;
end $$;
create trigger on_community_created after insert on public.communities
  for each row execute function public.on_community_created();

create table public.posts (
  id            uuid primary key default gen_random_uuid(),
  community_id  uuid not null references public.communities(id) on delete cascade,
  author_id     uuid references public.profiles(id) on delete set null,
  kind          text not null default 'text' check (kind in ('text','link')),
  title         text not null check (char_length(title) between 3 and 300),
  body          text check (char_length(body) <= 20000),
  url           text check (url ~* '^https?://'),
  score         int not null default 0,
  comment_count int not null default 0,
  is_locked     boolean not null default false,
  status        public.moderation_state not null default 'visible',
  fts           tsvector generated always as (
                  setweight(to_tsvector('english', coalesce(title,'')), 'A') ||
                  setweight(to_tsvector('english', coalesce(body,'')), 'C')) stored,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check ((kind = 'link' and url is not null) or kind = 'text')
);
create index posts_feed_idx on public.posts (community_id, status, created_at desc);
create index posts_top_idx on public.posts (community_id, status, score desc);
create index posts_author_idx on public.posts (author_id);
create index posts_fts_idx on public.posts using gin (fts);

create table public.post_votes (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  value      smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts(id) on delete cascade,
  author_id  uuid references public.profiles(id) on delete set null,
  parent_id  uuid references public.comments(id) on delete cascade,
  depth      smallint not null default 0 check (depth between 0 and 8),
  body       text not null check (char_length(body) between 1 and 10000),
  score      int not null default 0,
  status     public.moderation_state not null default 'visible',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id, created_at);
create index comments_parent_idx on public.comments (parent_id);

create table public.comment_votes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  value      smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create table public.post_bookmarks (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  post_id    uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table public.post_reports (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason      text not null check (char_length(reason) between 3 and 200),
  details     text check (char_length(details) <= 2000),
  status      public.report_status not null default 'open',
  handled_by  uuid references public.profiles(id) on delete set null,
  handled_at  timestamptz,
  created_at  timestamptz not null default now(),
  unique (post_id, reporter_id)
);
create index post_reports_status_idx on public.post_reports (status, created_at);

-- Q&A
create table public.questions (
  id                 uuid primary key default gen_random_uuid(),
  author_id          uuid references public.profiles(id) on delete set null,
  community_id       uuid references public.communities(id) on delete set null,
  title              text not null check (char_length(title) between 5 and 300),
  body               text check (char_length(body) <= 20000),
  accepted_answer_id uuid,
  status             public.moderation_state not null default 'visible',
  fts                tsvector generated always as (
                       setweight(to_tsvector('english', coalesce(title,'')), 'A') ||
                       setweight(to_tsvector('english', coalesce(body,'')), 'C')) stored,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index questions_fts_idx on public.questions using gin (fts);
create index questions_recent_idx on public.questions (status, created_at desc);

create table public.answers (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  author_id   uuid references public.profiles(id) on delete set null,
  body        text not null check (char_length(body) between 1 and 20000),
  score       int not null default 0,
  status      public.moderation_state not null default 'visible',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index answers_question_idx on public.answers (question_id, score desc);
alter table public.questions add constraint questions_accepted_fk
  foreign key (accepted_answer_id) references public.answers(id) on delete set null;

create table public.answer_votes (
  answer_id  uuid not null references public.answers(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  value      smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (answer_id, user_id)
);
create table public.question_followers (
  question_id uuid not null references public.questions(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (question_id, user_id)
);

-- Social
create table public.user_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followee_id uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index user_follows_followee_idx on public.user_follows (followee_id);

create table public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  type        text not null check (type in ('post_reply','comment_reply','answer','mention','announcement','moderation','system')),
  actor_id    uuid references public.profiles(id) on delete set null,
  entity_type text,
  entity_id   uuid,
  data        jsonb not null default '{}'::jsonb,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, read_at, created_at desc);

-- Content moderation & reporting
create table public.content_reports (
  id          uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('comment','question','answer','article','lesson','user')),
  target_id   uuid not null,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason      text not null check (char_length(reason) between 3 and 200),
  details     text check (char_length(details) <= 2000),
  status      public.report_status not null default 'open',
  handled_by  uuid references public.profiles(id) on delete set null,
  handled_at  timestamptz,
  created_at  timestamptz not null default now(),
  unique (target_type, target_id, reporter_id)
);
create index content_reports_status_idx on public.content_reports (status, created_at);

create table public.moderation_actions (
  id           uuid primary key default gen_random_uuid(),
  moderator_id uuid references public.profiles(id) on delete set null,
  community_id uuid references public.communities(id) on delete set null,
  action       text not null,
  target_type  text not null,
  target_id    uuid not null,
  reason       text,
  created_at   timestamptz not null default now()
);
create index moderation_actions_target_idx on public.moderation_actions (target_type, target_id);

-- Vote score maintenance (generic): TG_ARGV[0]=target table, [1]=fk column
create or replace function public.apply_vote() returns trigger
language plpgsql security definer set search_path = public as $$
declare delta int; tid uuid;
begin
  if tg_op = 'INSERT' then delta := new.value; tid := (to_jsonb(new)->>tg_argv[1])::uuid;
  elsif tg_op = 'UPDATE' then delta := new.value - old.value; tid := (to_jsonb(new)->>tg_argv[1])::uuid;
  else delta := -old.value; tid := (to_jsonb(old)->>tg_argv[1])::uuid; end if;
  if delta <> 0 then
    execute format('update public.%I set score = score + $1 where id = $2', tg_argv[0]) using delta, tid;
  end if;
  return null;
end $$;
create trigger post_votes_apply after insert or update or delete on public.post_votes
  for each row execute function public.apply_vote('posts','post_id');
create trigger comment_votes_apply after insert or update or delete on public.comment_votes
  for each row execute function public.apply_vote('comments','comment_id');
create trigger answer_votes_apply after insert or update or delete on public.answer_votes
  for each row execute function public.apply_vote('answers','answer_id');

-- Comments: depth, same-post parent, counters, locked threads, notifications.
create or replace function public.comments_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare p public.comments%rowtype; locked boolean; post_status public.moderation_state;
begin
  select is_locked, status into locked, post_status from public.posts where id = new.post_id;
  if not found then raise exception 'post not found'; end if;
  if (locked or post_status <> 'visible') and auth.uid() is not null and not public.is_admin() then
    raise exception 'this thread is closed to new comments';
  end if;
  if new.parent_id is not null then
    select * into p from public.comments where id = new.parent_id;
    if not found or p.post_id <> new.post_id then raise exception 'invalid parent comment'; end if;
    new.depth := p.depth + 1;
  else new.depth := 0; end if;
  return new;
end $$;
create trigger comments_before_insert before insert on public.comments
  for each row execute function public.comments_before_insert();

create or replace function public.comments_after_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare target uuid; kind text;
begin
  if tg_op = 'INSERT' then
    update public.posts set comment_count = comment_count + 1 where id = new.post_id;
    if new.parent_id is null then
      select author_id into target from public.posts where id = new.post_id; kind := 'post_reply';
    else
      select author_id into target from public.comments where id = new.parent_id; kind := 'comment_reply';
    end if;
    if target is not null and target is distinct from new.author_id then
      insert into public.notifications (user_id, type, actor_id, entity_type, entity_id, data)
      values (target, kind, new.author_id, 'comment', new.id, jsonb_build_object('post_id', new.post_id));
    end if;
  else
    update public.posts set comment_count = greatest(comment_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;
create trigger comments_after_write after insert or delete on public.comments
  for each row execute function public.comments_after_write();

create or replace function public.answers_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  select author_id into target from public.questions where id = new.question_id;
  if target is not null and target is distinct from new.author_id then
    insert into public.notifications (user_id, type, actor_id, entity_type, entity_id, data)
    values (target, 'answer', new.author_id, 'answer', new.id, jsonb_build_object('question_id', new.question_id));
  end if;
  -- followers of the question are told too
  insert into public.notifications (user_id, type, actor_id, entity_type, entity_id, data)
  select f.user_id, 'answer', new.author_id, 'answer', new.id, jsonb_build_object('question_id', new.question_id)
    from public.question_followers f
   where f.question_id = new.question_id
     and f.user_id is distinct from new.author_id and f.user_id is distinct from target;
  return null;
end $$;
create trigger answers_after_insert after insert on public.answers
  for each row execute function public.answers_after_insert();

-- Accepting an answer: only the question's author, only an answer to that question.
create or replace function public.accept_answer(p_answer uuid) returns void
language plpgsql security definer set search_path = public as $$
declare qid uuid;
begin
  select a.question_id into qid from public.answers a
    join public.questions q on q.id = a.question_id
   where a.id = p_answer and q.author_id = auth.uid();
  if qid is null then raise exception 'not allowed'; end if;
  update public.questions set accepted_answer_id = p_answer where id = qid;
end $$;

-- Moderation entry point: scoped permission check + audit record in one transaction.
create or replace function public.moderate_content(p_type text, p_id uuid, p_state public.moderation_state, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  if p_type = 'post' then select community_id into cid from public.posts where id = p_id;
  elsif p_type = 'comment' then
    select p.community_id into cid from public.comments c join public.posts p on p.id = c.post_id where c.id = p_id;
  elsif p_type = 'question' then select community_id into cid from public.questions where id = p_id;
  elsif p_type = 'answer' then
    select q.community_id into cid from public.answers a join public.questions q on q.id = a.question_id where a.id = p_id;
  else raise exception 'unsupported target type'; end if;
  if not (public.is_admin() or (cid is not null and public.is_community_mod(cid))) then
    raise exception 'not allowed';
  end if;
  if p_type = 'post' then update public.posts set status = p_state where id = p_id;
  elsif p_type = 'comment' then update public.comments set status = p_state where id = p_id;
  elsif p_type = 'question' then update public.questions set status = p_state where id = p_id;
  else update public.answers set status = p_state where id = p_id; end if;
  insert into public.moderation_actions (moderator_id, community_id, action, target_type, target_id, reason)
  values (auth.uid(), cid, case p_state when 'removed' then 'remove' else 'restore' end, p_type, p_id, p_reason);
end $$;


-- >>> MIGRATION: 0006_platform.sql
-- 0006 Platform: announcements, audit, settings, featured content, analytics, rate limits.
create table public.announcements (
  id           uuid primary key default gen_random_uuid(),
  community_id uuid references public.communities(id) on delete cascade,
  title        text not null,
  body         text not null,
  published_at timestamptz,
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index announcements_pub_idx on public.announcements (published_at desc);

create table public.audit_logs (
  id         uuid primary key default gen_random_uuid(),
  actor_id   uuid references public.profiles(id) on delete set null,
  action     text not null,
  entity     text not null,
  entity_id  uuid,
  metadata   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs (entity, entity_id);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);

create table public.platform_settings (
  key        text primary key,
  value      jsonb not null,
  is_public  boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.featured_content (
  id          uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('category','subject','topic','lesson','article','path','community','question')),
  target_id   uuid not null,
  slot        text not null default 'home',
  position    int  not null default 0,
  starts_at   timestamptz,
  ends_at     timestamptz,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (slot, target_type, target_id)
);

create table public.analytics_events (
  id         bigint generated always as identity primary key,
  user_id    uuid references public.profiles(id) on delete set null,
  event      text not null check (char_length(event) <= 80),
  props      jsonb not null default '{}'::jsonb check (pg_column_size(props) < 4096),
  created_at timestamptz not null default now()
);
create index analytics_events_idx on public.analytics_events (event, created_at desc);

-- Rate limiting for API routes (server only; see revokes in 0008).
create table public.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  hits         int not null default 1,
  primary key (key, window_start)
);
create or replace function public.check_rate_limit(p_key text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = public as $$
declare w timestamptz; n int;
begin
  w := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.rate_limits (key, window_start) values (p_key, w)
  on conflict (key, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into n;
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return n <= p_max;
end $$;


-- >>> MIGRATION: 0007_search_realtime_triggers.sql
-- 0007 Search, realtime publication, updated_at triggers.
create or replace function public.search_all(
  q text, types text[] default null, lim int default 20, off int default 0)
returns table (entity_type text, id uuid, title text, snippet text, rank real)
language sql stable security invoker set search_path = public, extensions as $$
  with tq as (select websearch_to_tsquery('english', q) as t),
  hits as (
    select 'lesson'::text as entity_type, l.id, l.title, left(l.summary, 200) as snippet,
           ts_rank(l.fts, tq.t)::real as rank from public.lessons l, tq where l.fts @@ tq.t
    union all
    select 'topic', t.id, t.title, left(t.summary, 200), ts_rank(t.fts, tq.t)::real
      from public.topics t, tq where t.fts @@ tq.t
    union all
    select 'article', a.id, a.title, left(a.summary, 200), ts_rank(a.fts, tq.t)::real
      from public.articles a, tq where a.fts @@ tq.t
    union all
    select 'post', p.id, p.title, left(p.body, 200), ts_rank(p.fts, tq.t)::real
      from public.posts p, tq where p.fts @@ tq.t and p.status = 'visible'
    union all
    select 'question', qn.id, qn.title, left(qn.body, 200), ts_rank(qn.fts, tq.t)::real
      from public.questions qn, tq where qn.fts @@ tq.t and qn.status = 'visible'
    union all
    select 'current_affairs', c.id, c.title, left(c.summary, 200), ts_rank(c.fts, tq.t)::real
      from public.current_affairs_items c, tq where c.fts @@ tq.t
    union all
    select 'category', c.id, c.name, left(c.description, 200), similarity(c.name, q)::real
      from public.categories c where strpos(lower(c.name), lower(q)) > 0
    union all
    select 'subject', s.id, s.name, left(s.description, 200), similarity(s.name, q)::real
      from public.subjects s where strpos(lower(s.name), lower(q)) > 0
    union all
    select 'path', lp.id, lp.title, left(lp.description, 200), similarity(lp.title, q)::real
      from public.learning_paths lp where strpos(lower(lp.title), lower(q)) > 0
    union all
    select 'user', pr.id, coalesce(pr.display_name, pr.username::text), pr.username::text, similarity(pr.username::text, q)::real
      from public.profiles pr
     where strpos(lower(pr.username::text), lower(q)) > 0 or strpos(lower(coalesce(pr.display_name,'')), lower(q)) > 0
  )
  select h.entity_type, h.id, h.title, h.snippet, h.rank from hits h
   where length(trim(q)) > 0 and (types is null or h.entity_type = any(types))
   order by h.rank desc, h.title
   limit least(greatest(lim, 1), 50) offset greatest(off, 0)
$$;

create or replace function public.search_suggest(prefix text, lim int default 8)
returns table (entity_type text, title text, slug text)
language sql stable security invoker set search_path = public as $$
  select * from (
    select 'subject'::text, s.name, s.slug from public.subjects s
     where starts_with(lower(s.name), lower(prefix))
    union all
    select 'topic', t.title, t.slug from public.topics t
     where starts_with(lower(t.title), lower(prefix))
  ) r where length(trim(prefix)) > 0
  order by 2 limit least(greatest(lim, 1), 20)
$$;

-- Realtime: only the tables clients actually subscribe to.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.notifications, public.posts, public.comments,
      public.announcements, public.answers, public.user_learning_progress;
  end if;
end $$;

-- updated_at on every table that has the column.
do $$ declare t text; begin
  for t in select c.relname from pg_class c
            join pg_namespace n on n.oid = c.relnamespace
            join pg_attribute a on a.attrelid = c.oid and a.attname = 'updated_at' and not a.attisdropped
           where n.nspname = 'public' and c.relkind = 'r' loop
    execute format('create trigger set_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;


-- >>> MIGRATION: 0008_rls.sql
-- 0008 Row Level Security + privilege hardening. Deny by default, allow narrowly.
do $$ declare t text; begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'r' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create or replace function public.is_community_owner(p_community uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.community_members
     where community_id = p_community and user_id = auth.uid() and role = 'owner')
$$;

-- Editors can read quiz answers (clients cannot: column privilege is revoked below).
create or replace function public.get_quiz_for_editing(p_quiz uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_editor() then raise exception 'not allowed'; end if;
  return (select jsonb_build_object('quiz', to_jsonb(q), 'questions', coalesce((
     select jsonb_agg(jsonb_build_object('question', to_jsonb(qq), 'options', (
        select coalesce(jsonb_agg(to_jsonb(o) order by o.position), '[]'::jsonb)
          from public.quiz_options o where o.question_id = qq.id)) order by qq.position)
       from public.quiz_questions qq where qq.quiz_id = q.id), '[]'::jsonb))
     from public.quizzes q where q.id = p_quiz);
end $$;

-- ---------- Profiles & roles ----------
create policy profiles_read on public.profiles for select to anon, authenticated
  using (visibility = 'public' or id = (select auth.uid()) or public.is_admin()
         or (visibility = 'members' and (select auth.uid()) is not null));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy roles_read on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy roles_admin_write on public.user_roles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Rows owned by one user ----------
do $$ declare t text; begin
  foreach t in array array['user_preferences','user_settings','user_interests','lesson_bookmarks',
                           'learning_goals','post_bookmarks'] loop
    execute format('create policy own_rows on public.%I for all to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
create policy progress_own on public.user_learning_progress for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.lessons l where l.id = lesson_id));
create policy completed_read on public.completed_lessons for select to authenticated
  using (user_id = (select auth.uid()));
create policy streak_read on public.learning_streaks for select to authenticated
  using (user_id = (select auth.uid()));
create policy attempts_read on public.quiz_attempts for select to authenticated
  using (user_id = (select auth.uid()));
create policy attempt_answers_read on public.quiz_answers for select to authenticated
  using (exists (select 1 from public.quiz_attempts a where a.id = attempt_id and a.user_id = (select auth.uid())));

-- ---------- Public knowledge content ----------
create policy categories_read on public.categories for select to anon, authenticated
  using (is_visible or public.is_editor());
create policy subjects_read on public.subjects for select to anon, authenticated
  using (is_visible or public.is_editor());
create policy subject_categories_read on public.subject_categories for select to anon, authenticated using (true);
create policy topics_read on public.topics for select to anon, authenticated
  using (status = 'published' or public.is_editor());
create policy related_read on public.related_topics for select to anon, authenticated using (true);
create policy topic_media_read on public.topic_media for select to anon, authenticated
  using (exists (select 1 from public.topics t where t.id = topic_id));
create policy lessons_read on public.lessons for select to anon, authenticated
  using (status = 'published' or public.is_editor());
create policy lesson_resources_read on public.lesson_resources for select to anon, authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id));
create policy lesson_references_read on public.lesson_references for select to anon, authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id));
create policy lesson_revisions_read on public.lesson_revisions for select to authenticated
  using (public.is_editor());
create policy quizzes_read on public.quizzes for select to anon, authenticated
  using ((status = 'published' and exists (select 1 from public.lessons l where l.id = lesson_id)) or public.is_editor());
create policy quiz_questions_read on public.quiz_questions for select to anon, authenticated
  using (exists (select 1 from public.quizzes q where q.id = quiz_id));
create policy quiz_options_read on public.quiz_options for select to anon, authenticated
  using (exists (select 1 from public.quiz_questions qq where qq.id = question_id));
create policy paths_read on public.learning_paths for select to anon, authenticated
  using (status = 'published' or public.is_editor());
create policy path_topics_read on public.learning_path_topics for select to anon, authenticated
  using (exists (select 1 from public.learning_paths p where p.id = path_id));
create policy articles_read on public.articles for select to anon, authenticated
  using (status = 'published' or public.is_editor());
create policy article_refs_read on public.article_references for select to anon, authenticated
  using (exists (select 1 from public.articles a where a.id = article_id));
create policy article_revs_read on public.article_revisions for select to anon, authenticated
  using (exists (select 1 from public.articles a where a.id = article_id));
create policy current_affairs_read on public.current_affairs_items for select to anon, authenticated
  using (status = 'published' or public.is_editor());
create policy daily_topics_read on public.daily_topics for select to anon, authenticated using (true);
create policy featured_read on public.featured_content for select to anon, authenticated
  using ((starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()) or public.is_editor());

-- Editors write; only admins delete the structural tables.
do $$ declare t text; begin
  foreach t in array array['categories','subjects','topics','lessons','articles'] loop
    execute format('create policy editors_insert on public.%I for insert to authenticated with check (public.is_editor())', t);
    execute format('create policy editors_update on public.%I for update to authenticated using (public.is_editor()) with check (public.is_editor())', t);
    execute format('create policy admins_delete on public.%I for delete to authenticated using (public.is_admin())', t);
  end loop;
  foreach t in array array['subject_categories','related_topics','topic_media','lesson_resources','lesson_references',
      'quizzes','quiz_questions','quiz_options','learning_paths','learning_path_topics','article_references',
      'current_affairs_items','source_feeds','feed_items','daily_topics','featured_content','curriculum_import_jobs'] loop
    execute format('create policy editors_write on public.%I for all to authenticated using (public.is_editor()) with check (public.is_editor())', t);
  end loop;
end $$;
create policy feeds_editor_read on public.source_feeds for select to authenticated using (public.is_editor());

-- ---------- Community ----------
create policy communities_read on public.communities for select to anon, authenticated
  using (status = 'active' or public.is_admin());
create policy communities_admin_insert on public.communities for insert to authenticated with check (public.is_admin());
create policy communities_update on public.communities for update to authenticated
  using (public.is_community_mod(id)) with check (public.is_community_mod(id));
create policy communities_admin_delete on public.communities for delete to authenticated using (public.is_admin());

create policy members_read on public.community_members for select to anon, authenticated using (true);
create policy members_join on public.community_members for insert to authenticated
  with check (user_id = (select auth.uid()) and role = 'member');
create policy members_leave on public.community_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_community_mod(community_id));
create policy members_roles on public.community_members for update to authenticated
  using (public.is_community_owner(community_id)) with check (public.is_community_owner(community_id));

alter table public.posts alter column author_id set default auth.uid();
alter table public.comments alter column author_id set default auth.uid();
alter table public.questions alter column author_id set default auth.uid();
alter table public.answers alter column author_id set default auth.uid();

create policy posts_read on public.posts for select to anon, authenticated
  using (status = 'visible' or author_id = (select auth.uid()) or public.is_community_mod(community_id));
create policy posts_insert on public.posts for insert to authenticated
  with check (author_id = (select auth.uid()) and public.is_community_member(community_id));
create policy posts_update_own on public.posts for update to authenticated
  using (author_id = (select auth.uid()) and status = 'visible') with check (author_id = (select auth.uid()));
create policy posts_delete_own on public.posts for delete to authenticated using (author_id = (select auth.uid()));

create policy comments_read on public.comments for select to anon, authenticated
  using (status = 'visible' or author_id = (select auth.uid())
         or exists (select 1 from public.posts p where p.id = post_id and public.is_community_mod(p.community_id)));
create policy comments_insert on public.comments for insert to authenticated
  with check (author_id = (select auth.uid())
              and exists (select 1 from public.posts p where p.id = post_id and p.status = 'visible'));
create policy comments_update_own on public.comments for update to authenticated
  using (author_id = (select auth.uid()) and status = 'visible') with check (author_id = (select auth.uid()));
create policy comments_delete_own on public.comments for delete to authenticated using (author_id = (select auth.uid()));

create policy post_votes_own on public.post_votes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id));
create policy comment_votes_own on public.comment_votes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.comments c where c.id = comment_id));
create policy answer_votes_own on public.answer_votes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.answers a where a.id = answer_id));
create policy question_followers_own on public.question_followers for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.questions q where q.id = question_id));

create policy post_reports_insert on public.post_reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id));
create policy post_reports_read on public.post_reports for select to authenticated
  using (reporter_id = (select auth.uid())
         or exists (select 1 from public.posts p where p.id = post_id and public.is_community_mod(p.community_id)));
create policy post_reports_handle on public.post_reports for update to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and public.is_community_mod(p.community_id)))
  with check (exists (select 1 from public.posts p where p.id = post_id and public.is_community_mod(p.community_id)));
create policy content_reports_insert on public.content_reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));
create policy content_reports_read on public.content_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or public.is_admin());
create policy content_reports_handle on public.content_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Q&A
create policy questions_read on public.questions for select to anon, authenticated
  using (status = 'visible' or author_id = (select auth.uid()) or public.is_admin()
         or (community_id is not null and public.is_community_mod(community_id)));
create policy questions_insert on public.questions for insert to authenticated
  with check (author_id = (select auth.uid()) and (community_id is null or public.is_community_member(community_id)));
create policy questions_update_own on public.questions for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy questions_delete_own on public.questions for delete to authenticated using (author_id = (select auth.uid()));
create policy answers_read on public.answers for select to anon, authenticated
  using (status = 'visible' or author_id = (select auth.uid()) or public.is_admin());
create policy answers_insert on public.answers for insert to authenticated
  with check (author_id = (select auth.uid())
              and exists (select 1 from public.questions q where q.id = question_id and q.status = 'visible'));
create policy answers_update_own on public.answers for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy answers_delete_own on public.answers for delete to authenticated using (author_id = (select auth.uid()));

-- Social
create policy follows_read on public.user_follows for select to authenticated
  using (follower_id = (select auth.uid()) or followee_id = (select auth.uid()));
create policy follows_insert on public.user_follows for insert to authenticated with check (follower_id = (select auth.uid()));
create policy follows_delete on public.user_follows for delete to authenticated using (follower_id = (select auth.uid()));
create policy blocks_own on public.user_blocks for all to authenticated
  using (blocker_id = (select auth.uid())) with check (blocker_id = (select auth.uid()));
create policy notifications_read on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notifications_delete on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

-- Platform
create policy announcements_read on public.announcements for select to anon, authenticated
  using ((published_at is not null and published_at <= now()
          and (community_id is null or public.is_community_member(community_id))) or public.is_admin());
create policy announcements_write on public.announcements for all to authenticated
  using (public.is_admin() or (community_id is not null and public.is_community_mod(community_id)))
  with check (public.is_admin() or (community_id is not null and public.is_community_mod(community_id)));
create policy mod_actions_read on public.moderation_actions for select to authenticated
  using (public.is_admin() or (community_id is not null and public.is_community_mod(community_id)));
create policy audit_read on public.audit_logs for select to authenticated using (public.is_admin());
create policy settings_read on public.platform_settings for select to anon, authenticated
  using (is_public or public.is_admin());
create policy settings_write on public.platform_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy analytics_insert on public.analytics_events for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
create policy analytics_read on public.analytics_events for select to authenticated using (public.is_admin());

-- ---------- Privilege hardening (defence in depth beneath RLS) ----------
revoke insert, update, delete, truncate on all tables in schema public from anon;
grant insert on public.analytics_events to anon;

-- Server-managed tables: clients never write directly.
revoke insert, update, delete on public.completed_lessons, public.learning_streaks, public.quiz_attempts,
  public.quiz_answers, public.audit_logs, public.moderation_actions, public.lesson_revisions from authenticated;
revoke all on public.rate_limits from anon, authenticated;
revoke execute on function public.check_rate_limit(text, int, int) from public, anon, authenticated;

-- Column-restricted writes (id is insertable so clients can mint UUIDs for optimistic UI): counters, status, plan and ownership are never client-editable.
revoke update on public.profiles from authenticated;
grant update (username, display_name, bio, avatar_url, visibility) on public.profiles to authenticated;

revoke insert, update on public.posts from authenticated;
grant insert (id, community_id, author_id, kind, title, body, url) on public.posts to authenticated;
grant update (title, body, url) on public.posts to authenticated;
revoke insert, update on public.comments from authenticated;
grant insert (id, post_id, author_id, parent_id, body) on public.comments to authenticated;
grant update (body) on public.comments to authenticated;
revoke insert, update on public.questions from authenticated;
grant insert (id, author_id, community_id, title, body) on public.questions to authenticated;
grant update (title, body) on public.questions to authenticated;
revoke insert, update on public.answers from authenticated;
grant insert (id, question_id, author_id, body) on public.answers to authenticated;
grant update (body) on public.answers to authenticated;

revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke update on public.communities from authenticated;
grant update (name, description) on public.communities to authenticated;
revoke update on public.post_reports, public.content_reports from authenticated;
grant update (status, handled_by, handled_at) on public.post_reports, public.content_reports to authenticated;

-- Quiz answers are hidden from every client; grading happens in submit_quiz_attempt().
revoke select on public.quiz_options from anon, authenticated;
grant select (id, question_id, option_text, position) on public.quiz_options to anon, authenticated;


-- >>> MIGRATION: 0009_api_functions.sql
-- 0009 Functions used by the API layer: slugify, atomic curriculum import, atomic quiz creation,
-- admin analytics, daily-topic scheduling.
create or replace function public.slugify(t text) returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(lower(replace(coalesce(t,''), '&', 'and')), '[^a-z0-9]+', '-', 'g'))
$$;

-- Bulk curriculum import. SECURITY INVOKER: editor RLS policies still apply.
-- p_data = {"categories":[{"code","name","description?","subjects":[{"name","topics":[{"title","summary?","difficulty?"}]}]}]}
-- Dry run does all the work inside a sub-transaction and rolls it back, so the report is exact.
create or replace function public.import_curriculum(p_data jsonb, p_dry_run boolean default true) returns jsonb
language plpgsql set search_path = public as $$
declare
  rep jsonb := jsonb_build_object('categories_created',0,'subjects_created',0,'topics_created',0,'skipped',0,'conflicts','[]'::jsonb);
  c jsonb; s jsonb; t jsonb; cid uuid; sid uuid; existing_cat uuid; n int;
begin
  if not public.is_editor() then raise exception 'not allowed'; end if;
  if jsonb_typeof(p_data->'categories') is distinct from 'array' then raise exception 'categories array required'; end if;
  if octet_length(p_data::text) > 2000000 then raise exception 'import too large'; end if;
  begin
    for c in select * from jsonb_array_elements(p_data->'categories') loop
      cid := null;
      select id into cid from public.categories
       where (nullif(c->>'code','') is not null and code = c->>'code') or lower(name) = lower(c->>'name') limit 1;
      if cid is null then
        if coalesce(c->>'code','') = '' or coalesce(c->>'name','') = '' then raise exception 'a new category needs code and name'; end if;
        insert into public.categories (code, slug, name, description, position)
        values (c->>'code', public.slugify(c->>'name'), c->>'name', c->>'description',
                coalesce((c->>'position')::int, (select coalesce(max(position),0)+1 from public.categories)))
        returning id into cid;
        rep := jsonb_set(rep, '{categories_created}', to_jsonb((rep->>'categories_created')::int + 1));
      end if;
      for s in select * from jsonb_array_elements(coalesce(c->'subjects','[]'::jsonb)) loop
        sid := null; existing_cat := null;
        select id, category_id into sid, existing_cat from public.subjects where lower(name) = lower(s->>'name');
        if sid is not null and existing_cat <> cid then
          rep := jsonb_set(rep, '{conflicts}', (rep->'conflicts') || jsonb_build_object('subject', s->>'name', 'reason', 'already exists in another category'));
          continue;
        end if;
        if sid is null then
          if exists (select 1 from public.subjects where slug = public.slugify(s->>'name')) then
            rep := jsonb_set(rep, '{conflicts}', (rep->'conflicts') || jsonb_build_object('subject', s->>'name', 'reason', 'slug already used'));
            continue;
          end if;
          insert into public.subjects (category_id, slug, name, position)
          values (cid, public.slugify(s->>'name'), s->>'name', (select coalesce(max(position),0)+1 from public.subjects where category_id = cid))
          returning id into sid;
          rep := jsonb_set(rep, '{subjects_created}', to_jsonb((rep->>'subjects_created')::int + 1));
        end if;
        for t in select * from jsonb_array_elements(coalesce(s->'topics','[]'::jsonb)) loop
          if exists (select 1 from public.topics where subject_id = sid and (lower(title) = lower(t->>'title') or slug = public.slugify(t->>'title'))) then
            rep := jsonb_set(rep, '{skipped}', to_jsonb((rep->>'skipped')::int + 1));
          else
            insert into public.topics (subject_id, slug, title, summary, difficulty, position)
            values (sid, public.slugify(t->>'title'), t->>'title', t->>'summary',
                    coalesce((t->>'difficulty')::public.difficulty_level, 'beginner'),
                    (select coalesce(max(position),0)+1 from public.topics where subject_id = sid));
            rep := jsonb_set(rep, '{topics_created}', to_jsonb((rep->>'topics_created')::int + 1));
          end if;
        end loop;
      end loop;
    end loop;
    if p_dry_run then raise exception 'dry run' using errcode = 'ARDRY'; end if;
  exception when sqlstate 'ARDRY' then null;
  end;
  return rep || jsonb_build_object('dry_run', p_dry_run);
end $$;

-- Atomic quiz creation. questions: [{"prompt","explanation?","options":[{"text","correct"}]}]
create or replace function public.create_quiz(p_lesson uuid, p_title text, p_pass_mark int, p_questions jsonb) returns uuid
language plpgsql set search_path = public as $$
declare qid uuid; qq uuid; q jsonb; o jsonb; i int := 0; j int; correct int;
begin
  if not public.is_editor() then raise exception 'not allowed'; end if;
  if jsonb_typeof(p_questions) is distinct from 'array' or jsonb_array_length(p_questions) = 0 then
    raise exception 'at least one question is required'; end if;
  insert into public.quizzes (lesson_id, title, pass_mark) values (p_lesson, p_title, coalesce(p_pass_mark, 70)) returning id into qid;
  for q in select * from jsonb_array_elements(p_questions) loop
    i := i + 1;
    if jsonb_typeof(q->'options') is distinct from 'array' or jsonb_array_length(q->'options') not between 2 and 6 then
      raise exception 'question % needs 2 to 6 options', i; end if;
    select count(*) into correct from jsonb_array_elements(q->'options') x where (x->>'correct')::boolean is true;
    if correct <> 1 then raise exception 'question % needs exactly one correct option', i; end if;
    insert into public.quiz_questions (quiz_id, prompt, explanation, position)
    values (qid, q->>'prompt', q->>'explanation', i) returning id into qq;
    j := 0;
    for o in select * from jsonb_array_elements(q->'options') loop
      j := j + 1;
      insert into public.quiz_options (question_id, option_text, is_correct, position)
      values (qq, o->>'text', coalesce((o->>'correct')::boolean, false), j);
    end loop;
  end loop;
  return qid;
end $$;

create or replace function public.admin_analytics() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'new_users_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'published_lessons', (select count(*) from public.lessons where status = 'published'),
    'draft_lessons', (select count(*) from public.lessons where status <> 'published'),
    'posts', (select count(*) from public.posts),
    'comments', (select count(*) from public.comments),
    'questions', (select count(*) from public.questions),
    'open_reports', (select count(*) from public.post_reports where status = 'open')
                  + (select count(*) from public.content_reports where status = 'open'),
    'events_14d', coalesce((select jsonb_agg(e) from (
        select date_trunc('day', created_at)::date as day, event, count(*) as count
          from public.analytics_events where created_at > now() - interval '14 days'
         group by 1, 2 order by 1 desc, 3 desc limit 200) e), '[]'::jsonb));
end $$;

-- Daily topic scheduling (server/cron only). Prefers topics that have a published lesson.
create or replace function public.fill_daily_topics(p_days int default 7) returns int
language plpgsql security definer set search_path = public as $$
declare d int; picked uuid; added int := 0;
begin
  for d in 0 .. greatest(p_days, 1) - 1 loop
    if not exists (select 1 from public.daily_topics where day = current_date + d) then
      select t.id into picked from public.topics t
       where t.status = 'published'
         and t.id not in (select topic_id from public.daily_topics where day > current_date - 365)
       order by exists (select 1 from public.lessons l where l.topic_id = t.id and l.status = 'published') desc, random()
       limit 1;
      if picked is null then
        select id into picked from public.topics where status = 'published' order by random() limit 1;
      end if;
      if picked is not null then
        insert into public.daily_topics (day, topic_id) values (current_date + d, picked) on conflict do nothing;
        added := added + 1;
      end if;
    end if;
  end loop;
  return added;
end $$;
revoke execute on function public.fill_daily_topics(int) from public, anon, authenticated;
grant execute on function public.fill_daily_topics(int) to service_role;


-- >>> SEED: seed.sql
-- Generated by seed/generate_seed.py. Idempotent. Run as a privileged role (SQL editor or service role).
insert into public.categories (code, slug, name, position) values
  ('A','thinking-and-intelligence','Thinking & Intelligence',1),
  ('B','mathematics','Mathematics',2),
  ('C','physics','Physics',3),
  ('D','chemistry','Chemistry',4),
  ('E','biology','Biology',5),
  ('F','medicine-and-human-body','Medicine & Human Body',6),
  ('G','computer-science','Computer Science',7),
  ('H','artificial-intelligence','Artificial Intelligence',8),
  ('I','data-and-analytics','Data & Analytics',9),
  ('J','economics','Economics',10),
  ('K','finance','Finance',11),
  ('L','business','Business',12),
  ('M','psychology','Psychology',13),
  ('N','communication-and-oratory','Communication & Oratory',14),
  ('O','literature','Literature',15),
  ('P','languages','Languages',16),
  ('Q','philosophy','Philosophy',17),
  ('R','history','History',18),
  ('S','political-science','Political Science',19),
  ('T','international-relations-and-geopolitics','International Relations & Geopolitics',20),
  ('U','law','Law',21),
  ('V','sociology-and-anthropology','Sociology & Anthropology',22),
  ('W','religion-and-mythology','Religion & Mythology',23),
  ('X','geography-and-earth-sciences','Geography & Earth Sciences',24),
  ('Y','engineering','Engineering',25),
  ('Z','technology','Technology',26),
  ('AA','design','Design',27),
  ('AB','architecture','Architecture',28),
  ('AC','arts','Arts',29),
  ('AD','human-performance','Human Performance',30),
  ('AE','relationships-and-society','Relationships & Society',31),
  ('AF','survival-and-practical-life','Survival & Practical Life',32),
  ('AG','agriculture-and-food','Agriculture & Food',33),
  ('AH','energy-and-environment','Energy & Environment',34),
  ('AI','media-and-information','Media & Information',35),
  ('AJ','research','Research',36),
  ('AK','creativity-and-innovation','Creativity & Innovation',37),
  ('AL','future-studies','Future Studies',38),
  ('AM','personal-mastery','Personal Mastery',39),
  ('AN','india-knowledge-programme','India Knowledge Programme',40),
  ('AO','sports-knowledge','Sports Knowledge',41)
on conflict (code) do nothing;

insert into public.subjects (category_id, slug, name, position)
select c.id, v.slug, v.name, v.pos from (values
  ('thinking-and-intelligence','critical-thinking','Critical Thinking',1),
  ('thinking-and-intelligence','rationality','Rationality',2),
  ('thinking-and-intelligence','first-principles-thinking','First Principles Thinking',3),
  ('thinking-and-intelligence','systems-thinking','Systems Thinking',4),
  ('thinking-and-intelligence','systems-dynamics','Systems Dynamics',5),
  ('thinking-and-intelligence','mental-models','Mental Models',6),
  ('thinking-and-intelligence','bayesian-reasoning','Bayesian Reasoning',7),
  ('thinking-and-intelligence','decision-theory','Decision Theory',8),
  ('thinking-and-intelligence','cognitive-biases','Cognitive Biases',9),
  ('thinking-and-intelligence','problem-solving','Problem Solving',10),
  ('thinking-and-intelligence','strategic-thinking','Strategic Thinking',11),
  ('thinking-and-intelligence','game-theory','Game Theory',12),
  ('thinking-and-intelligence','forecasting','Forecasting',13),
  ('thinking-and-intelligence','risk-analysis','Risk Analysis',14),
  ('thinking-and-intelligence','complexity-science','Complexity Science',15),
  ('thinking-and-intelligence','network-science','Network Science',16),
  ('thinking-and-intelligence','intelligence-analysis','Intelligence Analysis',17),
  ('thinking-and-intelligence','metacognition','Metacognition',18),
  ('thinking-and-intelligence','learning-science','Learning Science',19),
  ('thinking-and-intelligence','knowledge-management','Knowledge Management',20),
  ('thinking-and-intelligence','wisdom-studies','Wisdom Studies',21),
  ('mathematics','arithmetic','Arithmetic',1),
  ('mathematics','algebra','Algebra',2),
  ('mathematics','geometry','Geometry',3),
  ('mathematics','trigonometry','Trigonometry',4),
  ('mathematics','precalculus','Precalculus',5),
  ('mathematics','calculus','Calculus',6),
  ('mathematics','differential-equations','Differential Equations',7),
  ('mathematics','linear-algebra','Linear Algebra',8),
  ('mathematics','discrete-mathematics','Discrete Mathematics',9),
  ('mathematics','set-theory','Set Theory',10),
  ('mathematics','number-theory','Number Theory',11),
  ('mathematics','graph-theory','Graph Theory',12),
  ('mathematics','probability','Probability',13),
  ('mathematics','statistics','Statistics',14),
  ('mathematics','mathematical-modeling','Mathematical Modeling',15),
  ('mathematics','optimization','Optimization',16),
  ('mathematics','operations-research','Operations Research',17),
  ('mathematics','information-theory','Information Theory',18),
  ('physics','classical-mechanics','Classical Mechanics',1),
  ('physics','thermodynamics','Thermodynamics',2),
  ('physics','electromagnetism','Electromagnetism',3),
  ('physics','optics','Optics',4),
  ('physics','acoustics','Acoustics',5),
  ('physics','fluid-dynamics','Fluid Dynamics',6),
  ('physics','quantum-mechanics','Quantum Mechanics',7),
  ('physics','relativity','Relativity',8),
  ('physics','nuclear-physics','Nuclear Physics',9),
  ('physics','particle-physics','Particle Physics',10),
  ('physics','condensed-matter-physics','Condensed Matter Physics',11),
  ('physics','astrophysics','Astrophysics',12),
  ('physics','cosmology','Cosmology',13),
  ('chemistry','physical-chemistry','Physical Chemistry',1),
  ('chemistry','organic-chemistry','Organic Chemistry',2),
  ('chemistry','inorganic-chemistry','Inorganic Chemistry',3),
  ('chemistry','analytical-chemistry','Analytical Chemistry',4),
  ('chemistry','biochemistry','Biochemistry',5),
  ('chemistry','materials-chemistry','Materials Chemistry',6),
  ('chemistry','nanotechnology','Nanotechnology',7),
  ('biology','cell-biology','Cell Biology',1),
  ('biology','molecular-biology','Molecular Biology',2),
  ('biology','genetics','Genetics',3),
  ('biology','evolution','Evolution',4),
  ('biology','ecology','Ecology',5),
  ('biology','zoology','Zoology',6),
  ('biology','botany','Botany',7),
  ('biology','anatomy','Anatomy',8),
  ('biology','physiology','Physiology',9),
  ('biology','microbiology','Microbiology',10),
  ('biology','immunology','Immunology',11),
  ('biology','neuroscience','Neuroscience',12),
  ('biology','biotechnology','Biotechnology',13),
  ('medicine-and-human-body','human-anatomy','Human Anatomy',1),
  ('medicine-and-human-body','human-physiology','Human Physiology',2),
  ('medicine-and-human-body','nutrition','Nutrition',3),
  ('medicine-and-human-body','endocrinology','Endocrinology',4),
  ('medicine-and-human-body','sports-science','Sports Science',5),
  ('medicine-and-human-body','exercise-physiology','Exercise Physiology',6),
  ('medicine-and-human-body','sleep-science','Sleep Science',7),
  ('medicine-and-human-body','longevity-science','Longevity Science',8),
  ('medicine-and-human-body','public-health','Public Health',9),
  ('medicine-and-human-body','epidemiology','Epidemiology',10),
  ('medicine-and-human-body','first-aid','First Aid',11),
  ('medicine-and-human-body','emergency-medicine-basics','Emergency Medicine Basics',12),
  ('computer-science','computer-fundamentals','Computer Fundamentals',1),
  ('computer-science','programming','Programming',2),
  ('computer-science','data-structures','Data Structures',3),
  ('computer-science','algorithms','Algorithms',4),
  ('computer-science','object-oriented-programming','Object-Oriented Programming',5),
  ('computer-science','functional-programming','Functional Programming',6),
  ('computer-science','software-engineering','Software Engineering',7),
  ('computer-science','computer-architecture','Computer Architecture',8),
  ('computer-science','operating-systems','Operating Systems',9),
  ('computer-science','databases','Databases',10),
  ('computer-science','networking','Networking',11),
  ('computer-science','distributed-systems','Distributed Systems',12),
  ('computer-science','cybersecurity','Cybersecurity',13),
  ('computer-science','cryptography','Cryptography',14),
  ('computer-science','cloud-computing','Cloud Computing',15),
  ('computer-science','devops','DevOps',16),
  ('computer-science','web-development','Web Development',17),
  ('computer-science','mobile-development','Mobile Development',18),
  ('computer-science','game-development','Game Development',19),
  ('computer-science','embedded-systems','Embedded Systems',20),
  ('computer-science','compiler-design','Compiler Design',21),
  ('artificial-intelligence','artificial-intelligence','Artificial Intelligence',1),
  ('artificial-intelligence','machine-learning','Machine Learning',2),
  ('artificial-intelligence','deep-learning','Deep Learning',3),
  ('artificial-intelligence','neural-networks','Neural Networks',4),
  ('artificial-intelligence','reinforcement-learning','Reinforcement Learning',5),
  ('artificial-intelligence','natural-language-processing','Natural Language Processing',6),
  ('artificial-intelligence','computer-vision','Computer Vision',7),
  ('artificial-intelligence','ai-agents','AI Agents',8),
  ('artificial-intelligence','robotics','Robotics',9),
  ('artificial-intelligence','expert-systems','Expert Systems',10),
  ('artificial-intelligence','knowledge-graphs','Knowledge Graphs',11),
  ('artificial-intelligence','prompt-engineering','Prompt Engineering',12),
  ('artificial-intelligence','mlops','MLOps',13),
  ('artificial-intelligence','ai-safety','AI Safety',14),
  ('data-and-analytics','data-science','Data Science',1),
  ('data-and-analytics','data-engineering','Data Engineering',2),
  ('data-and-analytics','big-data','Big Data',3),
  ('data-and-analytics','visualization','Visualization',4),
  ('data-and-analytics','statistical-inference','Statistical Inference',5),
  ('data-and-analytics','predictive-analytics','Predictive Analytics',6),
  ('economics','microeconomics','Microeconomics',1),
  ('economics','macroeconomics','Macroeconomics',2),
  ('economics','monetary-economics','Monetary Economics',3),
  ('economics','fiscal-economics','Fiscal Economics',4),
  ('economics','development-economics','Development Economics',5),
  ('economics','behavioral-economics','Behavioral Economics',6),
  ('economics','international-economics','International Economics',7),
  ('economics','economic-history','Economic History',8),
  ('finance','personal-finance','Personal Finance',1),
  ('finance','accounting','Accounting',2),
  ('finance','corporate-finance','Corporate Finance',3),
  ('finance','banking','Banking',4),
  ('finance','insurance','Insurance',5),
  ('finance','taxation','Taxation',6),
  ('finance','investments','Investments',7),
  ('finance','stocks','Stocks',8),
  ('finance','bonds','Bonds',9),
  ('finance','mutual-funds','Mutual Funds',10),
  ('finance','etfs','ETFs',11),
  ('finance','portfolio-management','Portfolio Management',12),
  ('finance','risk-management','Risk Management',13),
  ('finance','financial-modeling','Financial Modeling',14),
  ('finance','valuation','Valuation',15),
  ('finance','real-estate','Real Estate',16),
  ('finance','venture-capital','Venture Capital',17),
  ('finance','private-equity','Private Equity',18),
  ('finance','trading','Trading',19),
  ('finance','technical-analysis','Technical Analysis',20),
  ('finance','fundamental-analysis','Fundamental Analysis',21),
  ('finance','quantitative-finance','Quantitative Finance',22),
  ('finance','futures','Futures',23),
  ('finance','options','Options',24),
  ('finance','derivatives','Derivatives',25),
  ('finance','market-microstructure','Market Microstructure',26),
  ('finance','behavioral-finance','Behavioral Finance',27),
  ('business','entrepreneurship','Entrepreneurship',1),
  ('business','product-management','Product Management',2),
  ('business','marketing','Marketing',3),
  ('business','sales','Sales',4),
  ('business','branding','Branding',5),
  ('business','consumer-psychology','Consumer Psychology',6),
  ('business','negotiation','Negotiation',7),
  ('business','leadership','Leadership',8),
  ('business','management','Management',9),
  ('business','operations','Operations',10),
  ('business','supply-chain','Supply Chain',11),
  ('business','organizational-behavior','Organizational Behavior',12),
  ('business','corporate-strategy','Corporate Strategy',13),
  ('psychology','cognitive-psychology','Cognitive Psychology',1),
  ('psychology','social-psychology','Social Psychology',2),
  ('psychology','personality-psychology','Personality Psychology',3),
  ('psychology','behavioral-psychology','Behavioral Psychology',4),
  ('psychology','developmental-psychology','Developmental Psychology',5),
  ('psychology','evolutionary-psychology','Evolutionary Psychology',6),
  ('psychology','positive-psychology','Positive Psychology',7),
  ('psychology','emotional-intelligence','Emotional Intelligence',8),
  ('communication-and-oratory','grammar','Grammar',1),
  ('communication-and-oratory','vocabulary','Vocabulary',2),
  ('communication-and-oratory','etymology','Etymology',3),
  ('communication-and-oratory','linguistics','Linguistics',4),
  ('communication-and-oratory','semantics','Semantics',5),
  ('communication-and-oratory','writing','Writing',6),
  ('communication-and-oratory','public-speaking','Public Speaking',7),
  ('communication-and-oratory','debate','Debate',8),
  ('communication-and-oratory','persuasion','Persuasion',9),
  ('communication-and-oratory','rhetoric','Rhetoric',10),
  ('communication-and-oratory','storytelling','Storytelling',11),
  ('communication-and-oratory','speech-writing','Speech Writing',12),
  ('communication-and-oratory','argumentation','Argumentation',13),
  ('communication-and-oratory','voice-modulation','Voice Modulation',14),
  ('communication-and-oratory','accent-training','Accent Training',15),
  ('communication-and-oratory','diplomatic-communication','Diplomatic Communication',16),
  ('communication-and-oratory','media-communication','Media Communication',17),
  ('literature','classical-literature','Classical Literature',1),
  ('literature','modern-literature','Modern Literature',2),
  ('literature','poetry','Poetry',3),
  ('literature','drama','Drama',4),
  ('literature','novels','Novels',5),
  ('literature','essays','Essays',6),
  ('literature','literary-criticism','Literary Criticism',7),
  ('literature','comparative-literature','Comparative Literature',8),
  ('languages','english','English',1),
  ('languages','sanskrit-basics','Sanskrit Basics',2),
  ('languages','hindi','Hindi',3),
  ('languages','bengali','Bengali',4),
  ('languages','foreign-languages','Foreign Languages',5),
  ('languages','translation-studies','Translation Studies',6),
  ('philosophy','logic','Logic',1),
  ('philosophy','ethics','Ethics',2),
  ('philosophy','epistemology','Epistemology',3),
  ('philosophy','metaphysics','Metaphysics',4),
  ('philosophy','existentialism','Existentialism',5),
  ('philosophy','stoicism','Stoicism',6),
  ('philosophy','political-philosophy','Political Philosophy',7),
  ('philosophy','philosophy-of-science','Philosophy of Science',8),
  ('philosophy','philosophy-of-mind','Philosophy of Mind',9),
  ('history','ancient-history','Ancient History',1),
  ('history','medieval-history','Medieval History',2),
  ('history','modern-history','Modern History',3),
  ('history','world-history','World History',4),
  ('history','indian-history','Indian History',5),
  ('history','military-history','Military History',6),
  ('history','history-of-science','History of Science',7),
  ('history','history-of-technology','History of Technology',8),
  ('political-science','political-theory','Political Theory',1),
  ('political-science','comparative-politics','Comparative Politics',2),
  ('political-science','public-policy','Public Policy',3),
  ('political-science','governance','Governance',4),
  ('political-science','elections','Elections',5),
  ('political-science','political-economy','Political Economy',6),
  ('political-science','diplomacy','Diplomacy',7),
  ('international-relations-and-geopolitics','international-relations','International Relations',1),
  ('international-relations-and-geopolitics','geopolitics','Geopolitics',2),
  ('international-relations-and-geopolitics','global-institutions','Global Institutions',3),
  ('international-relations-and-geopolitics','security-studies','Security Studies',4),
  ('international-relations-and-geopolitics','military-strategy','Military Strategy',5),
  ('international-relations-and-geopolitics','grand-strategy','Grand Strategy',6),
  ('international-relations-and-geopolitics','foreign-policy','Foreign Policy',7),
  ('international-relations-and-geopolitics','international-trade','International Trade',8),
  ('law','constitutional-law','Constitutional Law',1),
  ('law','civil-law','Civil Law',2),
  ('law','criminal-law','Criminal Law',3),
  ('law','contract-law','Contract Law',4),
  ('law','corporate-law','Corporate Law',5),
  ('law','consumer-protection','Consumer Protection',6),
  ('law','intellectual-property','Intellectual Property',7),
  ('law','cyber-law','Cyber Law',8),
  ('law','international-law','International Law',9),
  ('sociology-and-anthropology','sociology','Sociology',1),
  ('sociology-and-anthropology','anthropology','Anthropology',2),
  ('sociology-and-anthropology','human-behavior','Human Behavior',3),
  ('sociology-and-anthropology','social-structures','Social Structures',4),
  ('sociology-and-anthropology','culture','Culture',5),
  ('sociology-and-anthropology','civilization-studies','Civilization Studies',6),
  ('religion-and-mythology','hinduism','Hinduism',1),
  ('religion-and-mythology','buddhism','Buddhism',2),
  ('religion-and-mythology','jainism','Jainism',3),
  ('religion-and-mythology','sikhism','Sikhism',4),
  ('religion-and-mythology','islam','Islam',5),
  ('religion-and-mythology','christianity','Christianity',6),
  ('religion-and-mythology','judaism','Judaism',7),
  ('religion-and-mythology','comparative-religion','Comparative Religion',8),
  ('religion-and-mythology','mythology','Mythology',9),
  ('religion-and-mythology','theology','Theology',10),
  ('geography-and-earth-sciences','physical-geography','Physical Geography',1),
  ('geography-and-earth-sciences','human-geography','Human Geography',2),
  ('geography-and-earth-sciences','cartography','Cartography',3),
  ('geography-and-earth-sciences','geology','Geology',4),
  ('geography-and-earth-sciences','meteorology','Meteorology',5),
  ('geography-and-earth-sciences','climatology','Climatology',6),
  ('geography-and-earth-sciences','oceanography','Oceanography',7),
  ('geography-and-earth-sciences','environmental-science','Environmental Science',8),
  ('engineering','mechanical-engineering','Mechanical Engineering',1),
  ('engineering','electrical-engineering','Electrical Engineering',2),
  ('engineering','electronics','Electronics',3),
  ('engineering','civil-engineering','Civil Engineering',4),
  ('engineering','chemical-engineering','Chemical Engineering',5),
  ('engineering','aerospace-engineering','Aerospace Engineering',6),
  ('engineering','industrial-engineering','Industrial Engineering',7),
  ('engineering','robotics-engineering','Robotics Engineering',8),
  ('technology','internet-infrastructure','Internet Infrastructure',1),
  ('technology','semiconductors','Semiconductors',2),
  ('technology','telecommunications','Telecommunications',3),
  ('technology','blockchain','Blockchain',4),
  ('technology','cryptocurrency','Cryptocurrency',5),
  ('technology','web3','Web3',6),
  ('technology','quantum-computing','Quantum Computing',7),
  ('technology','emerging-technologies','Emerging Technologies',8),
  ('design','graphic-design','Graphic Design',1),
  ('design','ux-ui-design','UX/UI Design',2),
  ('design','product-design','Product Design',3),
  ('design','industrial-design','Industrial Design',4),
  ('design','design-thinking','Design Thinking',5),
  ('architecture','architecture','Architecture',1),
  ('architecture','urban-planning','Urban Planning',2),
  ('architecture','sustainable-design','Sustainable Design',3),
  ('arts','visual-arts','Visual Arts',1),
  ('arts','painting','Painting',2),
  ('arts','sculpture','Sculpture',3),
  ('arts','photography','Photography',4),
  ('arts','film-studies','Film Studies',5),
  ('arts','cinema','Cinema',6),
  ('arts','music-theory','Music Theory',7),
  ('arts','music-production','Music Production',8),
  ('human-performance','strength-training','Strength Training',1),
  ('human-performance','cardio','Cardio',2),
  ('human-performance','athletic-performance','Athletic Performance',3),
  ('human-performance','recovery','Recovery',4),
  ('human-performance','injury-prevention','Injury Prevention',5),
  ('human-performance','peak-performance-psychology','Peak Performance Psychology',6),
  ('relationships-and-society','friendship','Friendship',1),
  ('relationships-and-society','professional-networking','Professional Networking',2),
  ('relationships-and-society','family-dynamics','Family Dynamics',3),
  ('relationships-and-society','dating-psychology','Dating Psychology',4),
  ('relationships-and-society','conflict-resolution','Conflict Resolution',5),
  ('relationships-and-society','social-skills','Social Skills',6),
  ('survival-and-practical-life','survival-skills','Survival Skills',1),
  ('survival-and-practical-life','self-defense','Self-Defense',2),
  ('survival-and-practical-life','navigation','Navigation',3),
  ('survival-and-practical-life','disaster-preparedness','Disaster Preparedness',4),
  ('survival-and-practical-life','situational-awareness','Situational Awareness',5),
  ('survival-and-practical-life','home-maintenance','Home Maintenance',6),
  ('survival-and-practical-life','automotive-basics','Automotive Basics',7),
  ('survival-and-practical-life','personal-security','Personal Security',8),
  ('agriculture-and-food','agriculture','Agriculture',1),
  ('agriculture-and-food','food-science','Food Science',2),
  ('agriculture-and-food','nutrition-science','Nutrition Science',3),
  ('energy-and-environment','energy-systems','Energy Systems',1),
  ('energy-and-environment','renewable-energy','Renewable Energy',2),
  ('energy-and-environment','sustainability','Sustainability',3),
  ('energy-and-environment','climate-science','Climate Science',4),
  ('media-and-information','journalism','Journalism',1),
  ('media-and-information','media-literacy','Media Literacy',2),
  ('media-and-information','information-literacy','Information Literacy',3),
  ('media-and-information','propaganda-analysis','Propaganda Analysis',4),
  ('research','research-methodology','Research Methodology',1),
  ('research','experimental-design','Experimental Design',2),
  ('research','academic-writing','Academic Writing',3),
  ('research','scientific-publishing','Scientific Publishing',4),
  ('creativity-and-innovation','creativity','Creativity',1),
  ('creativity-and-innovation','innovation','Innovation',2),
  ('creativity-and-innovation','inventive-thinking','Inventive Thinking',3),
  ('creativity-and-innovation','systems-innovation','Systems Innovation',4),
  ('future-studies','futurology','Futurology',1),
  ('future-studies','technological-forecasting','Technological Forecasting',2),
  ('future-studies','civilizational-development','Civilizational Development',3),
  ('future-studies','human-progress','Human Progress',4),
  ('future-studies','existential-risks','Existential Risks',5),
  ('personal-mastery','productivity','Productivity',1),
  ('personal-mastery','time-management','Time Management',2),
  ('personal-mastery','habit-formation','Habit Formation',3),
  ('personal-mastery','discipline','Discipline',4),
  ('personal-mastery','focus','Focus',5),
  ('personal-mastery','self-awareness','Self-Awareness',6),
  ('personal-mastery','self-mastery','Self-Mastery',7),
  ('personal-mastery','character-development','Character Development',8),
  ('personal-mastery','lifelong-learning','Lifelong Learning',9),
  ('india-knowledge-programme','india-constitution-and-politics','India: Constitution and Politics',1),
  ('india-knowledge-programme','india-political-parties','India: Political Parties',2),
  ('india-knowledge-programme','india-states','India: States',3),
  ('india-knowledge-programme','india-union-territories','India: Union Territories',4),
  ('india-knowledge-programme','west-bengal-programme','West Bengal Programme',5),
  ('india-knowledge-programme','odisha-programme','Odisha Programme',6),
  ('india-knowledge-programme','india-current-affairs','India: Current Affairs',7),
  ('sports-knowledge','cricket','Cricket',1),
  ('sports-knowledge','football','Football',2),
  ('sports-knowledge','tennis','Tennis',3),
  ('sports-knowledge','badminton','Badminton',4),
  ('sports-knowledge','basketball','Basketball',5),
  ('sports-knowledge','volleyball','Volleyball',6),
  ('sports-knowledge','hockey','Hockey',7),
  ('sports-knowledge','athletics','Athletics',8),
  ('sports-knowledge','swimming','Swimming',9),
  ('sports-knowledge','boxing','Boxing',10),
  ('sports-knowledge','wrestling','Wrestling',11),
  ('sports-knowledge','weightlifting','Weightlifting',12),
  ('sports-knowledge','gymnastics','Gymnastics',13),
  ('sports-knowledge','table-tennis','Table Tennis',14),
  ('sports-knowledge','chess','Chess',15),
  ('sports-knowledge','formula-one','Formula One',16),
  ('sports-knowledge','motorsports','Motorsports',17),
  ('sports-knowledge','rugby','Rugby',18),
  ('sports-knowledge','golf','Golf',19),
  ('sports-knowledge','baseball','Baseball',20),
  ('sports-knowledge','american-football','American Football',21),
  ('sports-knowledge','cycling','Cycling',22),
  ('sports-knowledge','archery','Archery',23),
  ('sports-knowledge','shooting','Shooting',24),
  ('sports-knowledge','martial-arts','Martial Arts',25),
  ('sports-knowledge','olympic-sports','Olympic Sports',26),
  ('sports-knowledge','paralympic-sports','Paralympic Sports',27),
  ('sports-knowledge','esports','Esports',28)
) as v(cat_slug, slug, name, pos) join public.categories c on c.slug = v.cat_slug
on conflict (slug) do nothing;

insert into public.subject_categories (subject_id, category_id)
select s.id, c.id from (values
  ('logic','thinking-and-intelligence'),
  ('economic-history','history'),
  ('supply-chain','agriculture-and-food'),
  ('nutrition','agriculture-and-food'),
  ('nutrition-science','medicine-and-human-body'),
  ('indian-history','india-knowledge-programme')
) as v(subject_slug, cat_slug) join public.subjects s on s.slug = v.subject_slug join public.categories c on c.slug = v.cat_slug
on conflict do nothing;

-- Topics are navigation nodes (published). Lessons stay drafts until written and referenced.
insert into public.topics (subject_id, slug, title, position, status)
select s.id, v.slug, v.title, v.pos, 'published' from (values
  ('india-constitution-and-politics','constituent-assembly','Constituent Assembly',1),
  ('india-constitution-and-politics','making-of-the-constitution','Making of the Constitution',2),
  ('india-constitution-and-politics','constitutional-structure','Constitutional structure',3),
  ('india-constitution-and-politics','preamble','Preamble',4),
  ('india-constitution-and-politics','fundamental-rights','Fundamental Rights',5),
  ('india-constitution-and-politics','fundamental-duties','Fundamental Duties',6),
  ('india-constitution-and-politics','directive-principles','Directive Principles',7),
  ('india-constitution-and-politics','president','President',8),
  ('india-constitution-and-politics','prime-minister','Prime Minister',9),
  ('india-constitution-and-politics','parliament','Parliament',10),
  ('india-constitution-and-politics','lok-sabha','Lok Sabha',11),
  ('india-constitution-and-politics','rajya-sabha','Rajya Sabha',12),
  ('india-constitution-and-politics','supreme-court','Supreme Court',13),
  ('india-constitution-and-politics','high-courts','High Courts',14),
  ('india-constitution-and-politics','state-governments','State governments',15),
  ('india-constitution-and-politics','chief-ministers','Chief Ministers',16),
  ('india-constitution-and-politics','governors','Governors',17),
  ('india-constitution-and-politics','election-commission','Election Commission',18),
  ('india-constitution-and-politics','political-parties','Political parties',19),
  ('india-constitution-and-politics','centre-state-relations','Centre-state relations',20),
  ('india-constitution-and-politics','federalism','Federalism',21),
  ('india-constitution-and-politics','constitutional-amendments','Constitutional amendments',22),
  ('india-constitution-and-politics','important-legislation','Important legislation',23),
  ('india-constitution-and-politics','electoral-systems','Electoral systems',24),
  ('india-constitution-and-politics','panchayati-raj','Panchayati Raj',25),
  ('india-constitution-and-politics','local-government','Local government',26),
  ('india-constitution-and-politics','public-administration','Public administration',27),
  ('india-political-parties','party-system-overview','Party system overview',1),
  ('india-political-parties','bharatiya-janata-party','Bharatiya Janata Party',2),
  ('india-political-parties','indian-national-congress','Indian National Congress',3),
  ('india-political-parties','other-national-parties','Other national parties',4),
  ('india-political-parties','regional-parties','Regional parties',5),
  ('india-states','andhra-pradesh','Andhra Pradesh',1),
  ('india-states','arunachal-pradesh','Arunachal Pradesh',2),
  ('india-states','assam','Assam',3),
  ('india-states','bihar','Bihar',4),
  ('india-states','chhattisgarh','Chhattisgarh',5),
  ('india-states','goa','Goa',6),
  ('india-states','gujarat','Gujarat',7),
  ('india-states','haryana','Haryana',8),
  ('india-states','himachal-pradesh','Himachal Pradesh',9),
  ('india-states','jharkhand','Jharkhand',10),
  ('india-states','karnataka','Karnataka',11),
  ('india-states','kerala','Kerala',12),
  ('india-states','madhya-pradesh','Madhya Pradesh',13),
  ('india-states','maharashtra','Maharashtra',14),
  ('india-states','manipur','Manipur',15),
  ('india-states','meghalaya','Meghalaya',16),
  ('india-states','mizoram','Mizoram',17),
  ('india-states','nagaland','Nagaland',18),
  ('india-states','odisha','Odisha',19),
  ('india-states','punjab','Punjab',20),
  ('india-states','rajasthan','Rajasthan',21),
  ('india-states','sikkim','Sikkim',22),
  ('india-states','tamil-nadu','Tamil Nadu',23),
  ('india-states','telangana','Telangana',24),
  ('india-states','tripura','Tripura',25),
  ('india-states','uttar-pradesh','Uttar Pradesh',26),
  ('india-states','uttarakhand','Uttarakhand',27),
  ('india-states','west-bengal','West Bengal',28),
  ('india-union-territories','andaman-and-nicobar-islands','Andaman and Nicobar Islands',1),
  ('india-union-territories','chandigarh','Chandigarh',2),
  ('india-union-territories','dadra-and-nagar-haveli-and-daman-and-diu','Dadra and Nagar Haveli and Daman and Diu',3),
  ('india-union-territories','delhi','Delhi',4),
  ('india-union-territories','jammu-and-kashmir','Jammu and Kashmir',5),
  ('india-union-territories','ladakh','Ladakh',6),
  ('india-union-territories','lakshadweep','Lakshadweep',7),
  ('india-union-territories','puducherry','Puducherry',8),
  ('west-bengal-programme','history-of-bengal','History of Bengal',1),
  ('west-bengal-programme','bengal-renaissance','Bengal Renaissance',2),
  ('west-bengal-programme','bengal-partition','Bengal partition',3),
  ('west-bengal-programme','freedom-movement','Freedom movement',4),
  ('west-bengal-programme','language-and-literature','Language and literature',5),
  ('west-bengal-programme','kolkata-history','Kolkata history',6),
  ('west-bengal-programme','west-bengal-districts','West Bengal districts',7),
  ('west-bengal-programme','geography','Geography',8),
  ('west-bengal-programme','culture','Culture',9),
  ('west-bengal-programme','festivals','Festivals',10),
  ('west-bengal-programme','politics','Politics',11),
  ('west-bengal-programme','political-parties','Political parties',12),
  ('west-bengal-programme','state-government','State government',13),
  ('west-bengal-programme','economy','Economy',14),
  ('west-bengal-programme','agriculture','Agriculture',15),
  ('west-bengal-programme','industries','Industries',16),
  ('west-bengal-programme','education','Education',17),
  ('west-bengal-programme','art-and-cinema','Art and cinema',18),
  ('west-bengal-programme','music','Music',19),
  ('west-bengal-programme','famous-personalities','Famous personalities',20),
  ('west-bengal-programme','important-historical-movements','Important historical movements',21),
  ('odisha-programme','ancient-kalinga','Ancient Kalinga',1),
  ('odisha-programme','kalinga-war','Kalinga War',2),
  ('odisha-programme','formation-of-odisha','Formation of Odisha',3),
  ('odisha-programme','odisha-history','Odisha history',4),
  ('odisha-programme','geography','Geography',5),
  ('odisha-programme','districts','Districts',6),
  ('odisha-programme','culture','Culture',7),
  ('odisha-programme','languages','Languages',8),
  ('odisha-programme','temples','Temples',9),
  ('odisha-programme','economy','Economy',10),
  ('odisha-programme','politics','Politics',11),
  ('odisha-programme','government','Government',12),
  ('odisha-programme','industries','Industries',13),
  ('odisha-programme','tourism','Tourism',14),
  ('odisha-programme','important-personalities','Important personalities',15),
  ('india-current-affairs','government-announcements','Government announcements',1),
  ('india-current-affairs','new-laws','New laws',2),
  ('india-current-affairs','constitutional-amendments','Constitutional amendments',3),
  ('india-current-affairs','important-supreme-court-judgments','Important Supreme Court judgments',4),
  ('india-current-affairs','elections','Elections',5),
  ('india-current-affairs','union-budget','Union Budget',6),
  ('india-current-affairs','economic-developments','Economic developments',7),
  ('india-current-affairs','international-relations','International relations',8),
  ('india-current-affairs','global-conflicts','Global conflicts',9),
  ('india-current-affairs','science-and-technology-developments','Science and technology developments',10),
  ('indian-history','ancient-indian-civilizations','Ancient Indian civilizations',1),
  ('indian-history','indus-valley-civilization','Indus Valley Civilization',2),
  ('indian-history','vedic-period','Vedic period',3),
  ('indian-history','mauryan-empire','Mauryan Empire',4),
  ('indian-history','gupta-empire','Gupta Empire',5),
  ('indian-history','medieval-indian-kingdoms','Medieval Indian kingdoms',6),
  ('indian-history','delhi-sultanate','Delhi Sultanate',7),
  ('indian-history','mughal-empire','Mughal Empire',8),
  ('indian-history','regional-kingdoms','Regional kingdoms',9),
  ('indian-history','british-east-india-company','British East India Company',10),
  ('indian-history','british-colonial-rule','British colonial rule',11),
  ('indian-history','indian-freedom-movement','Indian freedom movement',12),
  ('indian-history','independence','Independence',13),
  ('indian-history','partition','Partition',14),
  ('indian-history','formation-of-the-republic','Formation of the Republic',15),
  ('indian-history','post-independence-development','Post-independence development',16),
  ('indian-history','major-historical-events','Major historical events',17),
  ('cricket','cricket-rules','Cricket: Rules',1),
  ('cricket','cricket-history','Cricket: History',2),
  ('cricket','cricket-terminology','Cricket: Terminology',3),
  ('cricket','cricket-major-competitions','Cricket: Major Competitions',4),
  ('cricket','cricket-strategies','Cricket: Strategies',5),
  ('cricket','cricket-records','Cricket: Records',6),
  ('cricket','cricket-important-athletes','Cricket: Important Athletes',7),
  ('football','football-rules','Football: Rules',1),
  ('football','football-history','Football: History',2),
  ('football','football-terminology','Football: Terminology',3),
  ('football','football-major-competitions','Football: Major Competitions',4),
  ('football','football-strategies','Football: Strategies',5),
  ('football','football-records','Football: Records',6),
  ('football','football-important-athletes','Football: Important Athletes',7),
  ('tennis','tennis-rules','Tennis: Rules',1),
  ('tennis','tennis-history','Tennis: History',2),
  ('tennis','tennis-terminology','Tennis: Terminology',3),
  ('tennis','tennis-major-competitions','Tennis: Major Competitions',4),
  ('tennis','tennis-strategies','Tennis: Strategies',5),
  ('tennis','tennis-records','Tennis: Records',6),
  ('tennis','tennis-important-athletes','Tennis: Important Athletes',7),
  ('badminton','badminton-rules','Badminton: Rules',1),
  ('badminton','badminton-history','Badminton: History',2),
  ('badminton','badminton-terminology','Badminton: Terminology',3),
  ('badminton','badminton-major-competitions','Badminton: Major Competitions',4),
  ('badminton','badminton-strategies','Badminton: Strategies',5),
  ('badminton','badminton-records','Badminton: Records',6),
  ('badminton','badminton-important-athletes','Badminton: Important Athletes',7),
  ('basketball','basketball-rules','Basketball: Rules',1),
  ('basketball','basketball-history','Basketball: History',2),
  ('basketball','basketball-terminology','Basketball: Terminology',3),
  ('basketball','basketball-major-competitions','Basketball: Major Competitions',4),
  ('basketball','basketball-strategies','Basketball: Strategies',5),
  ('basketball','basketball-records','Basketball: Records',6),
  ('basketball','basketball-important-athletes','Basketball: Important Athletes',7),
  ('volleyball','volleyball-rules','Volleyball: Rules',1),
  ('volleyball','volleyball-history','Volleyball: History',2),
  ('volleyball','volleyball-terminology','Volleyball: Terminology',3),
  ('volleyball','volleyball-major-competitions','Volleyball: Major Competitions',4),
  ('volleyball','volleyball-strategies','Volleyball: Strategies',5),
  ('volleyball','volleyball-records','Volleyball: Records',6),
  ('volleyball','volleyball-important-athletes','Volleyball: Important Athletes',7),
  ('hockey','hockey-rules','Hockey: Rules',1),
  ('hockey','hockey-history','Hockey: History',2),
  ('hockey','hockey-terminology','Hockey: Terminology',3),
  ('hockey','hockey-major-competitions','Hockey: Major Competitions',4),
  ('hockey','hockey-strategies','Hockey: Strategies',5),
  ('hockey','hockey-records','Hockey: Records',6),
  ('hockey','hockey-important-athletes','Hockey: Important Athletes',7),
  ('athletics','athletics-rules','Athletics: Rules',1),
  ('athletics','athletics-history','Athletics: History',2),
  ('athletics','athletics-terminology','Athletics: Terminology',3),
  ('athletics','athletics-major-competitions','Athletics: Major Competitions',4),
  ('athletics','athletics-strategies','Athletics: Strategies',5),
  ('athletics','athletics-records','Athletics: Records',6),
  ('athletics','athletics-important-athletes','Athletics: Important Athletes',7),
  ('swimming','swimming-rules','Swimming: Rules',1),
  ('swimming','swimming-history','Swimming: History',2),
  ('swimming','swimming-terminology','Swimming: Terminology',3),
  ('swimming','swimming-major-competitions','Swimming: Major Competitions',4),
  ('swimming','swimming-strategies','Swimming: Strategies',5),
  ('swimming','swimming-records','Swimming: Records',6),
  ('swimming','swimming-important-athletes','Swimming: Important Athletes',7),
  ('boxing','boxing-rules','Boxing: Rules',1),
  ('boxing','boxing-history','Boxing: History',2),
  ('boxing','boxing-terminology','Boxing: Terminology',3),
  ('boxing','boxing-major-competitions','Boxing: Major Competitions',4),
  ('boxing','boxing-strategies','Boxing: Strategies',5),
  ('boxing','boxing-records','Boxing: Records',6),
  ('boxing','boxing-important-athletes','Boxing: Important Athletes',7),
  ('wrestling','wrestling-rules','Wrestling: Rules',1),
  ('wrestling','wrestling-history','Wrestling: History',2),
  ('wrestling','wrestling-terminology','Wrestling: Terminology',3),
  ('wrestling','wrestling-major-competitions','Wrestling: Major Competitions',4),
  ('wrestling','wrestling-strategies','Wrestling: Strategies',5),
  ('wrestling','wrestling-records','Wrestling: Records',6),
  ('wrestling','wrestling-important-athletes','Wrestling: Important Athletes',7),
  ('weightlifting','weightlifting-rules','Weightlifting: Rules',1),
  ('weightlifting','weightlifting-history','Weightlifting: History',2),
  ('weightlifting','weightlifting-terminology','Weightlifting: Terminology',3),
  ('weightlifting','weightlifting-major-competitions','Weightlifting: Major Competitions',4),
  ('weightlifting','weightlifting-strategies','Weightlifting: Strategies',5),
  ('weightlifting','weightlifting-records','Weightlifting: Records',6),
  ('weightlifting','weightlifting-important-athletes','Weightlifting: Important Athletes',7),
  ('gymnastics','gymnastics-rules','Gymnastics: Rules',1),
  ('gymnastics','gymnastics-history','Gymnastics: History',2),
  ('gymnastics','gymnastics-terminology','Gymnastics: Terminology',3),
  ('gymnastics','gymnastics-major-competitions','Gymnastics: Major Competitions',4),
  ('gymnastics','gymnastics-strategies','Gymnastics: Strategies',5),
  ('gymnastics','gymnastics-records','Gymnastics: Records',6),
  ('gymnastics','gymnastics-important-athletes','Gymnastics: Important Athletes',7),
  ('table-tennis','table-tennis-rules','Table Tennis: Rules',1),
  ('table-tennis','table-tennis-history','Table Tennis: History',2),
  ('table-tennis','table-tennis-terminology','Table Tennis: Terminology',3),
  ('table-tennis','table-tennis-major-competitions','Table Tennis: Major Competitions',4),
  ('table-tennis','table-tennis-strategies','Table Tennis: Strategies',5),
  ('table-tennis','table-tennis-records','Table Tennis: Records',6),
  ('table-tennis','table-tennis-important-athletes','Table Tennis: Important Athletes',7),
  ('chess','chess-rules','Chess: Rules',1),
  ('chess','chess-history','Chess: History',2),
  ('chess','chess-terminology','Chess: Terminology',3),
  ('chess','chess-major-competitions','Chess: Major Competitions',4),
  ('chess','chess-strategies','Chess: Strategies',5),
  ('chess','chess-records','Chess: Records',6),
  ('chess','chess-important-athletes','Chess: Important Athletes',7),
  ('formula-one','formula-one-rules','Formula One: Rules',1),
  ('formula-one','formula-one-history','Formula One: History',2),
  ('formula-one','formula-one-terminology','Formula One: Terminology',3),
  ('formula-one','formula-one-major-competitions','Formula One: Major Competitions',4),
  ('formula-one','formula-one-strategies','Formula One: Strategies',5),
  ('formula-one','formula-one-records','Formula One: Records',6),
  ('formula-one','formula-one-important-athletes','Formula One: Important Athletes',7),
  ('motorsports','motorsports-rules','Motorsports: Rules',1),
  ('motorsports','motorsports-history','Motorsports: History',2),
  ('motorsports','motorsports-terminology','Motorsports: Terminology',3),
  ('motorsports','motorsports-major-competitions','Motorsports: Major Competitions',4),
  ('motorsports','motorsports-strategies','Motorsports: Strategies',5),
  ('motorsports','motorsports-records','Motorsports: Records',6),
  ('motorsports','motorsports-important-athletes','Motorsports: Important Athletes',7),
  ('rugby','rugby-rules','Rugby: Rules',1),
  ('rugby','rugby-history','Rugby: History',2),
  ('rugby','rugby-terminology','Rugby: Terminology',3),
  ('rugby','rugby-major-competitions','Rugby: Major Competitions',4),
  ('rugby','rugby-strategies','Rugby: Strategies',5),
  ('rugby','rugby-records','Rugby: Records',6),
  ('rugby','rugby-important-athletes','Rugby: Important Athletes',7),
  ('golf','golf-rules','Golf: Rules',1),
  ('golf','golf-history','Golf: History',2),
  ('golf','golf-terminology','Golf: Terminology',3),
  ('golf','golf-major-competitions','Golf: Major Competitions',4),
  ('golf','golf-strategies','Golf: Strategies',5),
  ('golf','golf-records','Golf: Records',6),
  ('golf','golf-important-athletes','Golf: Important Athletes',7),
  ('baseball','baseball-rules','Baseball: Rules',1),
  ('baseball','baseball-history','Baseball: History',2),
  ('baseball','baseball-terminology','Baseball: Terminology',3),
  ('baseball','baseball-major-competitions','Baseball: Major Competitions',4),
  ('baseball','baseball-strategies','Baseball: Strategies',5),
  ('baseball','baseball-records','Baseball: Records',6),
  ('baseball','baseball-important-athletes','Baseball: Important Athletes',7),
  ('american-football','american-football-rules','American Football: Rules',1),
  ('american-football','american-football-history','American Football: History',2),
  ('american-football','american-football-terminology','American Football: Terminology',3),
  ('american-football','american-football-major-competitions','American Football: Major Competitions',4),
  ('american-football','american-football-strategies','American Football: Strategies',5),
  ('american-football','american-football-records','American Football: Records',6),
  ('american-football','american-football-important-athletes','American Football: Important Athletes',7),
  ('cycling','cycling-rules','Cycling: Rules',1),
  ('cycling','cycling-history','Cycling: History',2),
  ('cycling','cycling-terminology','Cycling: Terminology',3),
  ('cycling','cycling-major-competitions','Cycling: Major Competitions',4),
  ('cycling','cycling-strategies','Cycling: Strategies',5),
  ('cycling','cycling-records','Cycling: Records',6),
  ('cycling','cycling-important-athletes','Cycling: Important Athletes',7),
  ('archery','archery-rules','Archery: Rules',1),
  ('archery','archery-history','Archery: History',2),
  ('archery','archery-terminology','Archery: Terminology',3),
  ('archery','archery-major-competitions','Archery: Major Competitions',4),
  ('archery','archery-strategies','Archery: Strategies',5),
  ('archery','archery-records','Archery: Records',6),
  ('archery','archery-important-athletes','Archery: Important Athletes',7),
  ('shooting','shooting-rules','Shooting: Rules',1),
  ('shooting','shooting-history','Shooting: History',2),
  ('shooting','shooting-terminology','Shooting: Terminology',3),
  ('shooting','shooting-major-competitions','Shooting: Major Competitions',4),
  ('shooting','shooting-strategies','Shooting: Strategies',5),
  ('shooting','shooting-records','Shooting: Records',6),
  ('shooting','shooting-important-athletes','Shooting: Important Athletes',7),
  ('martial-arts','martial-arts-rules','Martial Arts: Rules',1),
  ('martial-arts','martial-arts-history','Martial Arts: History',2),
  ('martial-arts','martial-arts-terminology','Martial Arts: Terminology',3),
  ('martial-arts','martial-arts-major-competitions','Martial Arts: Major Competitions',4),
  ('martial-arts','martial-arts-strategies','Martial Arts: Strategies',5),
  ('martial-arts','martial-arts-records','Martial Arts: Records',6),
  ('martial-arts','martial-arts-important-athletes','Martial Arts: Important Athletes',7),
  ('olympic-sports','olympic-sports-rules','Olympic Sports: Rules',1),
  ('olympic-sports','olympic-sports-history','Olympic Sports: History',2),
  ('olympic-sports','olympic-sports-terminology','Olympic Sports: Terminology',3),
  ('olympic-sports','olympic-sports-major-competitions','Olympic Sports: Major Competitions',4),
  ('olympic-sports','olympic-sports-strategies','Olympic Sports: Strategies',5),
  ('olympic-sports','olympic-sports-records','Olympic Sports: Records',6),
  ('olympic-sports','olympic-sports-important-athletes','Olympic Sports: Important Athletes',7),
  ('paralympic-sports','paralympic-sports-rules','Paralympic Sports: Rules',1),
  ('paralympic-sports','paralympic-sports-history','Paralympic Sports: History',2),
  ('paralympic-sports','paralympic-sports-terminology','Paralympic Sports: Terminology',3),
  ('paralympic-sports','paralympic-sports-major-competitions','Paralympic Sports: Major Competitions',4),
  ('paralympic-sports','paralympic-sports-strategies','Paralympic Sports: Strategies',5),
  ('paralympic-sports','paralympic-sports-records','Paralympic Sports: Records',6),
  ('paralympic-sports','paralympic-sports-important-athletes','Paralympic Sports: Important Athletes',7),
  ('esports','esports-rules','Esports: Rules',1),
  ('esports','esports-history','Esports: History',2),
  ('esports','esports-terminology','Esports: Terminology',3),
  ('esports','esports-major-competitions','Esports: Major Competitions',4),
  ('esports','esports-strategies','Esports: Strategies',5),
  ('esports','esports-records','Esports: Records',6),
  ('esports','esports-important-athletes','Esports: Important Athletes',7)
) as v(subject_slug, slug, title, pos) join public.subjects s on s.slug = v.subject_slug
on conflict (subject_id, slug) do nothing;

insert into public.communities (slug, name, description, is_official) select v.*, true from (values
  ('politics','ARETE / Politics','Discussion community for politics.'),
  ('philosophy','ARETE / Philosophy','Discussion community for philosophy.'),
  ('science','ARETE / Science','Discussion community for science.'),
  ('history','ARETE / History','Discussion community for history.'),
  ('technology','ARETE / Technology','Discussion community for technology.'),
  ('finance','ARETE / Finance','Discussion community for finance.'),
  ('fitness','ARETE / Fitness','Discussion community for fitness.'),
  ('literature','ARETE / Literature','Discussion community for literature.')
) as v(slug, name, description)
on conflict (slug) do nothing;

insert into public.platform_settings (key, value, is_public) values
  ('site_name', '"ARETE"', true),
  ('tagline', '"Become more than you are."', true)
on conflict (key) do nothing;


-- >>> SEED: editorial_seed.sql
-- =============================================================================
-- ARETE Editorial Content Seed (Phase 6)
-- Idempotent enrichment script to populate flagship published lessons, quizzes,
-- primary references, encyclopedia articles, learning paths, current affairs,
-- curated topic media, announcements, and daily topics.
-- Run AFTER supabase/migrations/0001..0009 and supabase/seed/seed.sql.
-- =============================================================================

-- 1. Core Foundation Topics across Thinking, Philosophy, Finance & Health
insert into public.topics (subject_id, slug, title, difficulty, position, status, summary)
select s.id, v.slug, v.title, v.diff::public.difficulty_level, v.pos, 'published', v.summary
from (values
  ('critical-thinking', 'critical-thinking-foundations', 'Foundations of Critical Thinking', 'beginner', 1, 'How to evaluate claims using evidence, causal reasoning, and structured skepticism.'),
  ('logic', 'logical-fallacies-and-arguments', 'Logical Fallacies & Valid Arguments', 'beginner', 1, 'Deductive validity, inductive strength, and spotting common reasoning traps.'),
  ('stoicism', 'stoicism-first-principles', 'Stoicism: Control, Virtue & Resilience', 'beginner', 1, 'Applying the dichotomy of control, premeditation of adversity, and duty-focused action.'),
  ('personal-finance', 'personal-finance-basics', 'Personal Finance: Cashflow, Buffer & Compounding', 'beginner', 1, 'Building an emergency reserve, avoiding high-interest debt, and long-horizon asset allocation.'),
  ('strength-training', 'strength-training-fundamentals', 'Principles of Progressive Strength Training', 'beginner', 1, 'Mechanical tension, progressive overload, recovery volume, and compound movement mechanics.'),
  ('sleep-science', 'sleep-architecture-and-circadian-rhythm', 'Sleep Architecture & Circadian Timing', 'beginner', 1, 'How NREM/REM cycles, morning light exposure, and sleep debt govern cognition and recovery.')
) as v(sub_slug, slug, title, diff, pos, summary)
join public.subjects s on s.slug = v.sub_slug
on conflict (subject_id, slug) do nothing;

-- 2. Published Learning Paths + Ordered Curriculum Steps
insert into public.learning_paths (slug, title, description, difficulty, status) values
  ('india-constitution-and-governance', 'India: Constitution & Republican Institutions', 'Understand the Constituent Assembly, Preamble, Fundamental Rights, Parliament, Federalism, and judicial review from primary constitutional text.', 'beginner', 'published'),
  ('rational-thinking-and-philosophy', 'Clear Thinking & Philosophical Foundations', 'Master critical thinking, formal and informal logic, cognitive fallacy detection, and practical Stoic ethics.', 'beginner', 'published'),
  ('wealth-health-and-personal-mastery', 'Capital, Strength & Sustainable Habits', 'Build durable financial reserves, progressive physical conditioning, and high-recovery sleep discipline.', 'beginner', 'published')
on conflict (slug) do nothing;

insert into public.learning_path_topics (path_id, topic_id, position)
select lp.id, t.id, v.pos
from (values
  ('india-constitution-and-governance', 'constituent-assembly', 1),
  ('india-constitution-and-governance', 'preamble', 2),
  ('india-constitution-and-governance', 'fundamental-rights', 3),
  ('india-constitution-and-governance', 'directive-principles', 4),
  ('india-constitution-and-governance', 'parliament', 5),
  ('india-constitution-and-governance', 'supreme-court', 6),
  ('rational-thinking-and-philosophy', 'critical-thinking-foundations', 1),
  ('rational-thinking-and-philosophy', 'logical-fallacies-and-arguments', 2),
  ('rational-thinking-and-philosophy', 'stoicism-first-principles', 3),
  ('wealth-health-and-personal-mastery', 'personal-finance-basics', 1),
  ('wealth-health-and-personal-mastery', 'strength-training-fundamentals', 2),
  ('wealth-health-and-personal-mastery', 'sleep-architecture-and-circadian-rhythm', 3)
) as v(path_slug, topic_slug, pos)
join public.learning_paths lp on lp.slug = v.path_slug
join public.topics t on t.slug = v.topic_slug
on conflict do nothing;

-- 3. Flagship 17-Section Published Lessons (draft -> reference -> published)
do $$
declare
  v_lesson_id uuid;
  v_quiz_id uuid;
  v_q1 uuid;
  v_q2 uuid;
begin
  -- LESSON A: Preamble of India
  if not exists (select 1 from public.lessons where slug = 'preamble-of-the-indian-constitution') then
    insert into public.lessons (topic_id, slug, title, summary, difficulty, reading_minutes, jurisdiction, status, search_text, body)
    select id, 'preamble-of-the-indian-constitution',
      'Understanding the Preamble of the Constitution of India',
      'An accurate, plain-English guide to the enacting clause, four core objectives, and Basic Structure jurisprudence surrounding India''s Preamble.',
      'beginner', 10, 'India', 'draft',
      'preamble constitution india sovereign socialist secular democratic republic justice liberty equality fraternity kesavananda bharati',
      jsonb_build_object(
        'intro', 'Every serious study of Indian constitutional law begins with the 73 words of the Preamble. Far from being ceremonial prose, the Preamble states who holds ultimate authority in the Republic and what kind of society the Constitution intends to sustain.',
        'what_is_this', 'The Preamble is the introductory philosophical and interpretive key to the Constitution of India, adopted by the Constituent Assembly on 26 November 1949 and brought into effect on 26 January 1950.',
        'why_it_matters', 'Whenever constitutional provisions are ambiguous, courts look to the Preamble to interpret legislative intent. Understanding it equips every citizen to judge laws, public debate, and institutional power against foundational promises.',
        'simple', 'Think of the Preamble as the Republic''s founding charter in one sentence: We, the people of India—not a monarch or colonial crown—give ourselves a Constitution committed to Justice, Liberty, Equality, and Fraternity.',
        'detailed', E'The text contains four structural parts:\n1. Source of Authority: "We, the people of India" affirms popular sovereignty.\n2. Nature of the Indian State: Sovereign, Socialist, Secular, Democratic, Republic ("Socialist" and "Secular" were inserted by the 42nd Constitutional Amendment Act, 1976 alongside "integrity").\n3. Objectives: Justice (social, economic, political), Liberty (thought, expression, belief, faith, worship), Equality (status and opportunity), and Fraternity (assuring individual dignity and national unity and integrity).\n4. Date of Adoption: 26 November 1949.',
        'examples', jsonb_build_array(
          jsonb_build_object('title', 'Kesavananda Bharati v. State of Kerala (1973)', 'description', 'A 13-judge Supreme Court bench overruled earlier hesitation and held that the Preamble is an integral part of the Constitution and reflects its unalterable Basic Structure.'),
          jsonb_build_object('title', 'S.R. Bommai v. Union of India (1994)', 'description', 'The Supreme Court invoked Secularism and Federalism—anchored in the Preamble—as part of the Basic Structure limiting arbitrary dismissal of state governments.')
        ),
        'concepts', jsonb_build_array(
          jsonb_build_object('term', 'Popular Sovereignty', 'explanation', 'All constitutional authority originates with the electorate, not Parliament or the Executive alone.'),
          jsonb_build_object('term', 'Basic Structure Doctrine', 'explanation', 'Parliament can amend constitutional provisions under Article 368, but cannot destroy essential constitutional identity.')
        ),
        'history', 'Moved originally as the Objectives Resolution by Jawaharlal Nehru on 13 December 1946 and adopted by the Constituent Assembly on 22 January 1947, the resolution was later refined by the Drafting Committee chaired by Dr. B.R. Ambedkar.',
        'applications', jsonb_build_array(
          'Evaluating whether proposed legislation respects equality of status and opportunity.',
          'Distinguishing constitutional rights (enforceable under Part III) from general preambular ideals.'
        ),
        'misconceptions', jsonb_build_array(
          jsonb_build_object('misconception', 'The Preamble alone creates directly enforceable standalone legal claims in court.', 'reality', 'The Preamble guides constitutional interpretation and expresses Basic Structure values, while specific enforceable rights derive from Articles in Part III and other operative provisions.'),
          jsonb_build_object('misconception', 'The words Socialist and Secular were always in the 1950 original text.', 'reality', 'Both words (and "integrity") were added by the 42nd Amendment Act in 1976, though secular equality and social welfare protections already existed across Parts III and IV.')
        ),
        'terminology', jsonb_build_array(
          jsonb_build_object('term', 'Republic', 'definition', 'A state where the head of state (President) is elected rather than hereditary.'),
          jsonb_build_object('term', 'Fraternity', 'definition', 'Shared civic solidarity guaranteeing both individual dignity and national unity.')
        ),
        'takeaways', jsonb_build_array(
          'Authority flows from "We, the people of India", adopted on 26 November 1949.',
          'The Preamble is part of the Constitution and illuminates the Basic Structure doctrine.',
          'The 42nd Amendment (1976) inserted "Socialist", "Secular", and "and integrity".'
        )
      )
    from public.topics where slug = 'preamble'
    returning id into v_lesson_id;

    if v_lesson_id is not null then
      insert into public.lesson_references (lesson_id, citation, url, source_type, accessed_on, position) values
        (v_lesson_id, 'Constitution of India — Full Text (Legislative Department, Ministry of Law & Justice)', 'https://legislative.gov.in/constitution-of-india/', 'official', '2026-12-01', 1),
        (v_lesson_id, 'Kesavananda Bharati Sripadagalvaru v. State of Kerala, (1973) 4 SCC 225', 'https://main.sci.gov.in/', 'primary', '2026-12-01', 2);

      insert into public.lesson_resources (lesson_id, kind, title, url, creator, position) values
        (v_lesson_id, 'book', 'Introduction to the Constitution of India — Durga Das Basu', null, 'D.D. Basu', 1),
        (v_lesson_id, 'video', 'Samvidhaan: The Making of the Constitution of India (Official Series)', 'https://www.youtube.com/watch?v=0U9KDQnIsKc', 'Sansad TV / Rajya Sabha TV', 2);

      update public.lessons
        set status = 'published', review_status = 'verified', last_verified_on = current_date
        where id = v_lesson_id;

      insert into public.quizzes (lesson_id, title, pass_mark, status)
        values (v_lesson_id, 'Preamble & Constitutional Principles Check', 70, 'published')
        returning id into v_quiz_id;

      insert into public.quiz_questions (quiz_id, prompt, explanation, position)
        values (v_quiz_id, 'In which landmark case did the Supreme Court hold that the Preamble forms an integral part of the Constitution and embodies its Basic Structure?', 'Kesavananda Bharati v. State of Kerala (1973) settled that the Preamble is part of the Constitution.', 1)
        returning id into v_q1;

      insert into public.quiz_options (question_id, option_text, is_correct, position) values
        (v_q1, 'Kesavananda Bharati v. State of Kerala (1973)', true, 1),
        (v_q1, 'A.K. Gopalan v. State of Madras (1950)', false, 2),
        (v_q1, 'Berubari Union Case (1960)', false, 3);

      insert into public.quiz_questions (quiz_id, prompt, explanation, position)
        values (v_quiz_id, 'Which Constitutional Amendment added the terms "Socialist", "Secular", and "integrity" to the Preamble?', 'The 42nd Constitutional Amendment Act of 1976 introduced those three terms.', 2)
        returning id into v_q2;

      insert into public.quiz_options (question_id, option_text, is_correct, position) values
        (v_q2, '44th Amendment Act (1978)', false, 1),
        (v_q2, '42nd Amendment Act (1976)', true, 2),
        (v_q2, '1st Amendment Act (1951)', false, 3);
    end if;
  end if;

  -- LESSON B: Critical Thinking Foundations
  if not exists (select 1 from public.lessons where slug = 'foundations-of-critical-thinking') then
    insert into public.lessons (topic_id, slug, title, summary, difficulty, reading_minutes, status, search_text, body)
    select id, 'foundations-of-critical-thinking',
      'Critical Thinking: Separating Evidence from Assumption',
      'How to evaluate arguments systematically by checking hidden premises, empirical evidence, falsifiability, and alternative explanations.',
      'beginner', 11, 'draft',
      'critical thinking rationality bayesian evidence steelman falsifiability cognitive bias arguments',
      jsonb_build_object(
        'intro', 'Most bad decisions do not happen because people lack information; they happen because people accept unexamined assumptions or mistake confidence for proof.',
        'what_is_this', 'Critical thinking is the disciplined habit of testing claims against logic and verifiable evidence before adopting them as beliefs.',
        'why_it_matters', 'Whether reading news, evaluating medical or financial claims, or debating policy, structured skepticism prevents manipulation and sharpens judgment.',
        'simple', 'Before agreeing with any claim, ask three questions: What exactly is being claimed? What evidence would prove it wrong? And what is the strongest argument from the other side?',
        'detailed', E'Rigorous reasoning relies on four repeatable practices:\n1. Clarify Terms & Claims: Strip away vague rhetoric until the core factual claim is testable.\n2. Inspect Implicit Premises: Uncover hidden assumptions connecting evidence to conclusion.\n3. Check Base Rates & Counter-Evidence: A dramatic anecdote is not statistical proof.\n4. Steelman Before Refuting: Restate an opponent''s position in its strongest fair form before critiquing it.',
        'examples', jsonb_build_array(
          jsonb_build_object('title', 'Survivorship Bias in Entrepreneurship', 'description', 'Reading biographies of ten billion-dollar founders ignores ten thousand similar companies that made the exact same decisions and failed.'),
          jsonb_build_object('title', 'Correlation vs. Causation in Health Headlines', 'description', 'An observational survey linking coffee drinkers to longer life may reflect confounding lifestyle variables rather than caffeine alone.')
        ),
        'concepts', jsonb_build_array(
          jsonb_build_object('term', 'Falsifiability', 'explanation', 'A meaningful empirical claim specifies what observable evidence could prove it wrong.'),
          jsonb_build_object('term', 'Steelmanning', 'explanation', 'Engaging with the strongest rational version of a counter-argument rather than a weak caricature (strawman).')
        ),
        'applications', jsonb_build_array(
          'Checking primary sources behind sensational statistics before sharing them.',
          'Separating factual disagreements ("what happened") from value disagreements ("what should we prioritize").'
        ),
        'misconceptions', jsonb_build_array(
          jsonb_build_object('misconception', 'Critical thinking means rejecting everything or arguing aggressively.', 'reality', 'True critical thinking calibrates confidence to evidence—updating smoothly when stronger data arrives.')
        ),
        'takeaways', jsonb_build_array(
          'Separate verifiable facts from interpretation and value judgments.',
          'Always consider base rates, sample size, and alternative hypotheses.',
          'Steelman opposing arguments before forming final conclusions.'
        )
      )
    from public.topics where slug = 'critical-thinking-foundations'
    returning id into v_lesson_id;

    if v_lesson_id is not null then
      insert into public.lesson_references (lesson_id, citation, url, source_type, accessed_on, position) values
        (v_lesson_id, 'Stanford Encyclopedia of Philosophy — Critical Thinking', 'https://plato.stanford.edu/entries/critical-thinking/', 'academic', '2026-12-01', 1);
      insert into public.lesson_resources (lesson_id, kind, title, url, creator, position) values
        (v_lesson_id, 'video', 'CrashCourse Philosophy #1: What is Philosophy & Critical Reasoning', 'https://www.youtube.com/watch?v=1A_CAkYt3GY', 'CrashCourse', 1),
        (v_lesson_id, 'book', 'Thinking, Fast and Slow — Daniel Kahneman', null, 'Daniel Kahneman', 2);

      update public.lessons
        set status = 'published', review_status = 'verified', last_verified_on = current_date
        where id = v_lesson_id;

      insert into public.quizzes (lesson_id, title, pass_mark, status)
        values (v_lesson_id, 'Critical Thinking Fundamentals Quiz', 70, 'published')
        returning id into v_quiz_id;

      insert into public.quiz_questions (quiz_id, prompt, explanation, position)
        values (v_quiz_id, 'What does "steelmanning" an argument mean?', 'Steelmanning strengthens the opposing argument so your analysis addresses its best version.', 1)
        returning id into v_q1;

      insert into public.quiz_options (question_id, option_text, is_correct, position) values
        (v_q1, 'Representing an opposing view in its strongest, fairest form before critiquing it', true, 1),
        (v_q1, 'Ignoring evidence that contradicts your view', false, 2),
        (v_q1, 'Exaggerating a weak flaw to dismiss a speaker', false, 3);
    end if;
  end if;

  -- LESSON C: Personal Finance Basics
  if not exists (select 1 from public.lessons where slug = 'personal-finance-cashflow-compounding') then
    insert into public.lessons (topic_id, slug, title, summary, difficulty, reading_minutes, jurisdiction, status, search_text, body)
    select id, 'personal-finance-cashflow-compounding',
      'Personal Finance: Liquidity, Protection & Long-Term Compounding',
      'A disciplined sequence for managing income, eliminating toxic debt, insulating against emergencies, and compounding capital safely.',
      'beginner', 12, 'India / Global', 'draft',
      'personal finance emergency fund term insurance compounding index funds debt savings',
      jsonb_build_object(
        'intro', 'Financial security is not built on predicting short-term stock tips; it is engineered through cashflow discipline, downside protection, and time in productive assets.',
        'what_is_this', 'Personal finance is the system you use to govern earning, spending, risk transfer (insurance), emergency liquidity, and long-horizon investing.',
        'why_it_matters', 'Without an emergency buffer and insurance, a single medical bill or layoff forces high-interest borrowing and liquidating investments at the worst time.',
        'simple', 'Follow the order of operations: (1) Know your monthly burn rate, (2) Pay off high-interest debt, (3) Save 6 months of expenses in liquid cash, (4) Insure catastrophic risks (health + pure term life if dependents exist), (5) Invest surplus consistently.',
        'detailed', E'A resilient personal balance sheet rests on four pillars:\n1. Savings Rate First: Wealth accumulation in the early years is driven far more by savings rate than chasing an extra 2% return.\n2. Emergency Liquidity: 3–6 months of core living expenses held in a liquid account or sweep-in deposit—not volatile equities.\n3. Pure Protection Over Bundled Products: Separate insurance from investment (e.g., term life cover rather than high-fee endowment policies).\n4. Inflation-Beating Compounding: Diversified, low-cost equity and debt instruments held consistently across market cycles.',
        'examples', jsonb_build_array(
          jsonb_build_object('title', 'The True Cost of Revolving Credit Card Debt', 'description', 'Carrying a balance at 36–42% APR mathematically guarantees negative wealth growth faster than almost any safe investment can compound.'),
          jsonb_build_object('title', '10-Year Head Start Effect', 'description', 'Starting regular investing at age 22 versus age 32 often doubles final retirement capital at the exact same annual contribution rate due to compounding exponents.')
        ),
        'concepts', jsonb_build_array(
          jsonb_build_object('term', 'Real Return', 'explanation', 'Nominal investment return minus inflation—the actual change in your purchasing power.'),
          jsonb_build_object('term', 'Expense Ratio', 'explanation', 'Annual fee deducted by a fund; seemingly small 1.5% differences compound into huge drags over 20 years.')
        ),
        'misconceptions', jsonb_build_array(
          jsonb_build_object('misconception', 'You need a large lump sum before investing matters.', 'reality', 'Consistent monthly automated contributions build both capital and behavioral immunity to market noise.')
        ),
        'takeaways', jsonb_build_array(
          'Protect downside first with a 3–6 month liquid reserve and adequate health cover.',
          'Eliminate high-interest consumer debt before pursuing volatile returns.',
          'Keep fees low and evaluate returns after inflation and taxes.'
        )
      )
    from public.topics where slug = 'personal-finance-basics'
    returning id into v_lesson_id;

    if v_lesson_id is not null then
      insert into public.lesson_references (lesson_id, citation, url, source_type, accessed_on, position) values
        (v_lesson_id, 'SEBI Investor Education Portal — Financial Planning Basics', 'https://investor.sebi.gov.in/', 'official', '2026-12-01', 1),
        (v_lesson_id, 'Reserve Bank of India — Financial Literacy Guides', 'https://www.rbi.org.in/financialeducation/', 'official', '2026-12-01', 2);
      insert into public.lesson_resources (lesson_id, kind, title, url, creator, position) values
        (v_lesson_id, 'book', 'The Psychology of Money — Morgan Housel', null, 'Morgan Housel', 1);

      update public.lessons
        set status = 'published', review_status = 'verified', last_verified_on = current_date
        where id = v_lesson_id;
    end if;
  end if;

  -- LESSON D: Strength Training Fundamentals
  if not exists (select 1 from public.lessons where slug = 'progressive-strength-training-principles') then
    insert into public.lessons (topic_id, slug, title, summary, difficulty, reading_minutes, status, search_text, body)
    select id, 'progressive-strength-training-principles',
      'Progressive Strength Training: Tension, Volume & Recovery',
      'Evidence-based physiological principles governing skeletal muscle hypertrophy, maximal force production, and tendon longevity.',
      'beginner', 10, 'draft',
      'strength training hypertrophy progressive overload mechanical tension protein sleep recovery',
      jsonb_build_object(
        'intro', 'Physical strength is one of the highest-return investments a young man can make—improving metabolic health, bone density, posture, stress resilience, and athletic output for decades.',
        'what_is_this', 'Resistance training applies controlled mechanical force to muscle fibers and connective tissue so the body adapts by becoming stronger and more resilient.',
        'simple', 'Lift weights through a full controlled range of motion close to technical failure, gradually add a small amount of weight or reps over weeks, eat sufficient protein, and sleep 7–9 hours so adaptation actually occurs.',
        'detailed', E'Training adaptation follows clear biological mechanisms:\n1. Mechanical Tension: Heavy or high-effort contractions trigger mechanosensors inside muscle fibers.\n2. Progressive Overload: Without gradually increasing challenge (load, reps, or control), adaptation plateaus.\n3. Stimulus-Recovery-Adaptation: Training breaks homeostasis; strength actually increases during sleep and nutrition recovery.\n4. Technique & Joint Integrity: Tendons adapt more slowly than muscles—controlled eccentrics prevent ego-lifting injuries.',
        'misconceptions', jsonb_build_array(
          jsonb_build_object('misconception', 'More workouts every single day always produce faster strength.', 'reality', 'Exceeding recoverable volume degrades force output, elevates fatigue, and increases joint strain.')
        ),
        'takeaways', jsonb_build_array(
          'Master compound movement patterns (squat, hinge, push, pull, carry) before chasing weight.',
          'Log sessions so overload is measurable across months rather than guessed.',
          'Recovery (protein + 7–9 hours sleep) completes the training signal.'
        ),
        'medical_disclaimer', 'Educational Information Notice: Training guidance here is for general fitness literacy and is not individualized medical or rehabilitation advice. Consult a qualified physician before starting intense exercise if you have pre-existing cardiovascular or joint conditions.'
      )
    from public.topics where slug = 'strength-training-fundamentals'
    returning id into v_lesson_id;

    if v_lesson_id is not null then
      insert into public.lesson_references (lesson_id, citation, url, source_type, accessed_on, position) values
        (v_lesson_id, 'WHO Guidelines on Physical Activity and Sedentary Behaviour', 'https://www.who.int/publications/i/item/9789240015128', 'official', '2026-12-01', 1);
      update public.lessons
        set status = 'published', review_status = 'verified', last_verified_on = current_date
        where id = v_lesson_id;
    end if;
  end if;
end $$;

-- 4. Reference Encyclopedia Articles
insert into public.articles (slug, title, summary, status, review_status, last_verified_on, published_at, search_text, body)
values
  (
    'constitution-of-india-reference-guide',
    'Constitution of India: Structure, Amendments & Key Doctrines',
    'A reference overview of the 1950 Constitution, federal distribution of powers, fundamental rights, and landmark constitutional doctrines.',
    'published', 'verified', current_date, now(),
    'constitution india federalism basic structure article 21 parliament supreme court',
    jsonb_build_object(
      'infobox', jsonb_build_object('Adopted', '26 November 1949', 'Effective Date', '26 January 1950', 'Drafting Chair', 'Dr. B.R. Ambedkar'),
      'sections', jsonb_build_array(
        jsonb_build_object('heading', 'Overview & Adoption', 'content', 'Enacted by the Constituent Assembly on 26 November 1949, the Constitution establishes a sovereign democratic republic with a parliamentary system of government and an independent judiciary.'),
        jsonb_build_object('heading', 'Federal Structure & Schedules', 'content', 'Legislative subjects are organized into the Union List, State List, and Concurrent List under the Seventh Schedule, balancing national unity with regional governance across 28 States and 8 Union Territories.')
      )
    )
  ),
  (
    'logical-fallacies-field-reference',
    'Logical Fallacies: A Quick Reference Compendium',
    'Structured catalogue of formal and informal fallacies frequently encountered in media, politics, and daily debate.',
    'published', 'verified', current_date, now(),
    'logical fallacies strawman ad hominem false dilemma circular reasoning base rate fallacy',
    jsonb_build_object(
      'infobox', jsonb_build_object('Discipline', 'Philosophy & Logic', 'Scope', 'Informal & Formal Fallacies'),
      'sections', jsonb_build_array(
        jsonb_build_object('heading', 'Relevance & Diversion Fallacies', 'content', 'Ad Hominem attacks the character of the speaker rather than the truth of the premise; Red Herring shifts focus to an emotional side issue; Strawman misrepresents the argument to make it easy to knock down.'),
        jsonb_build_object('heading', 'Causal & Statistical Fallacies', 'content', 'Post Hoc Ergo Propter Hoc infers causation solely from sequence; False Dilemma forces a complex spectrum into two extreme options.')
      )
    )
  )
on conflict (slug) do nothing;

insert into public.article_references (article_id, citation, url, position)
select a.id, 'Constitution of India — Legislative Department Official Portal', 'https://legislative.gov.in/constitution-of-india/', 1
from public.articles a where a.slug = 'constitution-of-india-reference-guide'
and not exists (select 1 from public.article_references r where r.article_id = a.id);

insert into public.article_references (article_id, citation, url, position)
select a.id, 'Stanford Encyclopedia of Philosophy — Fallacies', 'https://plato.stanford.edu/entries/fallacies/', 1
from public.articles a where a.slug = 'logical-fallacies-field-reference'
and not exists (select 1 from public.article_references r where r.article_id = a.id);

-- 5. Date-Aware Current Affairs Briefs (must include last_verified_on & sources)
insert into public.current_affairs_items (title, summary, body, jurisdiction, published_on, last_verified_on, temporal_status, sources, status)
select v.title, v.summary, v.body, v.jur, v.pub::date, v.ver::date, v.temp, v.src::jsonb, 'published'
from (values
  (
    'Union Budget & Fiscal Consolidation Framework',
    'How capital expenditure priorities, fiscal deficit targets, and direct/indirect tax frameworks shape public infrastructure and household planning.',
    'Track annual Finance Act provisions directly against Ministry of Finance budget documents and RBI monetary policy statements to distinguish announced targets from actual revised estimates.',
    'India', '2026-02-01', '2026-12-01', 'current',
    '[{"title":"Ministry of Finance — Union Budget Portal","url":"https://www.indiabudget.gov.in/"},{"title":"Reserve Bank of India","url":"https://www.rbi.org.in/"}]'
  ),
  (
    'Constitutional Bench Review & Electoral Transparency',
    'Key Supreme Court principles governing fundamental rights, disclosure norms in public life, and institutional checks.',
    'Constitutional benches interpret the intersection between Article 19(1)(a) informational rights of voters and statutory regulatory mechanisms.',
    'India', '2026-06-15', '2026-12-01', 'current',
    '[{"title":"Supreme Court of India — Official Judgments","url":"https://main.sci.gov.in/"},{"title":"Press Information Bureau","url":"https://pib.gov.in/"}]'
  ),
  (
    'Bharatiya Nyaya Sanhita (BNS) Transition Overview',
    'Replacement of colonial-era criminal codes (IPC, CrPC, Evidence Act) with BNS, BNSS, and BSA effective 1 July 2024.',
    'Understanding both transitional applicability for pre-July 2024 offences and updated procedural timelines introduced under the new criminal statutes.',
    'India', '2024-07-01', '2026-12-01', 'historical',
    '[{"title":"Ministry of Home Affairs / Legislative Department","url":"https://legislative.gov.in/"}]'
  )
) as v(title, summary, body, jur, pub, ver, temp, src)
where not exists (select 1 from public.current_affairs_items ca where ca.title = v.title);

-- 6. Verified Curated Topic Media
insert into public.topic_media (topic_id, kind, title, url, creator, note, position)
select t.id, v.kind, v.title, v.url, v.creator, v.note, v.pos
from (values
  ('critical-thinking-foundations', 'video', 'Crash Course Philosophy — 46-Episode Series on Logic & Ethics', 'https://www.youtube.com/playlist?list=PL8dPuuaLjXtNgK6MZucdYldNkMybYIHKR', 'CrashCourse / Hank Green', 'Structured beginner introduction to logic, arguments, epistemology, and moral philosophy.', 1),
  ('preamble', 'video', 'Samvidhaan: Making of the Constitution of India', 'https://www.youtube.com/watch?v=0U9KDQnIsKc', 'Sansad TV', 'Dramatized historical series following the Constituent Assembly debates.', 1),
  ('cricket-rules', 'video', 'MCC Laws of Cricket Explained', 'https://www.youtube.com/watch?v=AqtpNkMvj5Y', 'Marylebone Cricket Club / Official', 'Clear breakdown of scoring, dismissals, fielding rules, and match formats.', 1)
) as v(topic_slug, kind, title, url, creator, note, pos)
join public.topics t on t.slug = v.topic_slug
where not exists (
  select 1 from public.topic_media tm where tm.topic_id = t.id and tm.title = v.title
);

-- 7. Official Platform Welcome Announcement
insert into public.announcements (title, body, published_at)
select
  'Welcome to the ARETE Digital Academy',
  'All curriculum tracks, 17-section topic guides, source-verified India & Current Affairs briefs, Q&A desk, and community reading rooms are live. Join any room to start publishing.',
  now()
where not exists (
  select 1 from public.announcements where title = 'Welcome to the ARETE Digital Academy'
);

-- 8. Populate Next 7 Days of Daily Learning Topics
select public.fill_daily_topics(7);


-- >>> BACKFILL EXISTING AUTH USERS & GRANT ADMIN
with candidate_users as (
  select
    u.id,
    u.created_at,
    left(
      rpad(
        coalesce(
          nullif(lower(regexp_replace(split_part(coalesce(u.email, ''), '@', 1), '[^a-z0-9_]', '_', 'g')), ''),
          'user_' || left(replace(u.id::text, '-', ''), 8)
        ),
        3,
        '0'
      ),
      24
    ) as base_username,
    coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(coalesce(u.email, ''), '@', 1)) as display_name,
    u.raw_user_meta_data->>'avatar_url' as avatar_url
  from auth.users u
),
ranked_users as (
  select
    *,
    row_number() over (partition by base_username order by created_at asc, id asc) as rn
  from candidate_users
)
insert into public.profiles (id, username, display_name, avatar_url)
select
  id,
  case when rn = 1 then base_username else left(base_username, 23) || '_' || left(replace(id::text, '-', ''), 6) end,
  display_name,
  avatar_url
from ranked_users
on conflict (id) do nothing;

insert into public.user_preferences (user_id)
select id from public.profiles on conflict (user_id) do nothing;

insert into public.user_settings (user_id)
select id from public.profiles on conflict (user_id) do nothing;

insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role
from auth.users
order by created_at asc
limit 1
on conflict (user_id, role) do nothing;

notify pgrst, 'reload schema';
