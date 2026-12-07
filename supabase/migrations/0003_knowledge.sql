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
