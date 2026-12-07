-- 0004 Learning: interests, progress, bookmarks, streaks, goals, quizzes.
create table public.user_interests (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, category_id)
);

create table public.user_learning_progress (
  user_id        uuid not null references public.profiles(id) on delete cascade,
  lesson_id      uuid not null references public.lessons(id) on delete cascade,
  status         text not null default 'in_progress' check (status in ('in_progress','completed')),
  progress_pct   int  not null default 0 check (progress_pct between 0 and 100),
  last_viewed_at timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index ulp_user_recent_idx on public.user_learning_progress (user_id, last_viewed_at desc);

create table public.completed_lessons (
  user_id      uuid not null references public.profiles(id) on delete cascade,
  lesson_id    uuid not null references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index completed_lessons_user_idx on public.completed_lessons (user_id, completed_at desc);

create table public.lesson_bookmarks (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  lesson_id  uuid not null references public.lessons(id) on delete cascade,
  note       text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create table public.learning_streaks (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  current_streak int  not null default 0,
  longest_streak int  not null default 0,
  last_active_on date,
  updated_at     timestamptz not null default now()
);

create table public.learning_goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 120),
  target_type  text not null default 'lessons' check (target_type in ('lessons','minutes','days')),
  target_count int  not null default 1 check (target_count > 0),
  due_on       date,
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index learning_goals_user_idx on public.learning_goals (user_id);

-- Streak maintenance (internal; not callable by clients).
create or replace function public.touch_streak(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare tz text; today date; s public.learning_streaks%rowtype;
begin
  select coalesce((select timezone from public.user_settings where user_id = p_user), 'UTC') into tz;
  today := (now() at time zone tz)::date;
  insert into public.learning_streaks (user_id) values (p_user) on conflict do nothing;
  select * into s from public.learning_streaks where user_id = p_user for update;
  if s.last_active_on = today then return; end if;
  if s.last_active_on = today - 1 then s.current_streak := s.current_streak + 1;
  else s.current_streak := 1; end if;
  update public.learning_streaks
     set current_streak = s.current_streak,
         longest_streak = greatest(longest_streak, s.current_streak),
         last_active_on = today, updated_at = now()
   where user_id = p_user;
end $$;
revoke execute on function public.touch_streak(uuid) from public, anon, authenticated;

create or replace function public.on_progress_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'completed' then
    insert into public.completed_lessons (user_id, lesson_id) values (new.user_id, new.lesson_id)
    on conflict do nothing;
    new.progress_pct := 100;
  end if;
  perform public.touch_streak(new.user_id);
  return new;
end $$;
create trigger on_progress_write before insert or update on public.user_learning_progress
  for each row execute function public.on_progress_write();

-- Quizzes. Correct answers are never readable by clients; grading is server-side.
create table public.quizzes (
  id         uuid primary key default gen_random_uuid(),
  lesson_id  uuid not null references public.lessons(id) on delete cascade,
  title      text not null,
  pass_mark  int not null default 70 check (pass_mark between 0 and 100),
  status     public.content_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index quizzes_lesson_idx on public.quizzes (lesson_id);

create table public.quiz_questions (
  id          uuid primary key default gen_random_uuid(),
  quiz_id     uuid not null references public.quizzes(id) on delete cascade,
  prompt      text not null,
  explanation text,
  position    int not null default 0
);
create index quiz_questions_quiz_idx on public.quiz_questions (quiz_id, position);

create table public.quiz_options (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  option_text text not null,
  is_correct  boolean not null default false,
  position    int not null default 0
);
create index quiz_options_question_idx on public.quiz_options (question_id, position);
create unique index quiz_options_one_correct on public.quiz_options (question_id) where is_correct;

create table public.quiz_attempts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  quiz_id    uuid not null references public.quizzes(id) on delete cascade,
  score      int not null,
  max_score  int not null,
  passed     boolean not null,
  created_at timestamptz not null default now()
);
create index quiz_attempts_user_idx on public.quiz_attempts (user_id, created_at desc);

create table public.quiz_answers (
  attempt_id  uuid not null references public.quiz_attempts(id) on delete cascade,
  question_id uuid not null references public.quiz_questions(id) on delete cascade,
  option_id   uuid references public.quiz_options(id) on delete set null,
  is_correct  boolean not null,
  primary key (attempt_id, question_id)
);

-- Atomic server-side grading. answers: [{"question_id": "...", "option_id": "..."}]
create or replace function public.submit_quiz_attempt(p_quiz uuid, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); q public.quizzes%rowtype; attempt uuid;
  total int := 0; got int := 0; rec record; chosen uuid; ok boolean; review jsonb := '[]'::jsonb;
begin
  if uid is null then raise exception 'authentication required'; end if;
  select qz.* into q from public.quizzes qz
    join public.lessons l on l.id = qz.lesson_id
   where qz.id = p_quiz and qz.status = 'published' and l.status = 'published';
  if not found then raise exception 'quiz not available'; end if;
  if jsonb_typeof(p_answers) <> 'array' then raise exception 'answers must be an array'; end if;
  select count(*) into total from public.quiz_questions where quiz_id = p_quiz;
  if total = 0 then raise exception 'quiz has no questions'; end if;
  insert into public.quiz_attempts (user_id, quiz_id, score, max_score, passed)
  values (uid, p_quiz, 0, total, false) returning id into attempt;
  for rec in select * from public.quiz_questions where quiz_id = p_quiz order by position loop
    select (a->>'option_id')::uuid into chosen
      from jsonb_array_elements(p_answers) a where (a->>'question_id')::uuid = rec.id limit 1;
    select coalesce((select o.is_correct from public.quiz_options o
                      where o.id = chosen and o.question_id = rec.id), false) into ok;
    if ok then got := got + 1; end if;
    insert into public.quiz_answers (attempt_id, question_id, option_id, is_correct)
    values (attempt, rec.id,
            (select o.id from public.quiz_options o where o.id = chosen and o.question_id = rec.id), ok);
    review := review || jsonb_build_object(
      'question_id', rec.id, 'correct', ok, 'explanation', rec.explanation,
      'correct_option_id', (select o.id from public.quiz_options o where o.question_id = rec.id and o.is_correct));
  end loop;
  update public.quiz_attempts
     set score = got, passed = (got * 100 / total) >= q.pass_mark where id = attempt;
  perform public.touch_streak(uid);
  return jsonb_build_object('attempt_id', attempt, 'score', got, 'max_score', total,
                            'passed', (got * 100 / total) >= q.pass_mark, 'review', review);
end $$;
