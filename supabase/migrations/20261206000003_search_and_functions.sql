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
