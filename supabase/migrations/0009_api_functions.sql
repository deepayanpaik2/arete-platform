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
