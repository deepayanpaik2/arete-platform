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
