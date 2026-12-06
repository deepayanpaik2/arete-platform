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
  if new.primary_role is distinct from old.primary_role
     and current_user not in ('postgres', 'supabase_admin')
     and coalesce(auth.role(), '') <> 'service_role'
     and not public.is_admin() then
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
