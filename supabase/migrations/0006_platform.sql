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
