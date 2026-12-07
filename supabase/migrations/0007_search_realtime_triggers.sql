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
