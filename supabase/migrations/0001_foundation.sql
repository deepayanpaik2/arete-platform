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
