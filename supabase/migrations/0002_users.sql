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
