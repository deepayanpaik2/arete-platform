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
