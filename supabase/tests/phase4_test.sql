-- Phase 4 database function tests. Run after rls_test.sql setup (reuses test.* helpers and users).
insert into auth.users (id,email) values ('00000000-0000-0000-0000-0000000000a1','p4a@x.test'),('00000000-0000-0000-0000-0000000000a2','p4e@x.test') on conflict do nothing;
insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000a2','editor') on conflict do nothing;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
select test.check('P4 plain user cannot import', test.try($q$select public.import_curriculum('{"categories":[]}'::jsonb,true)$q$)<>'ok');
select test.check('P4 plain user cannot create quiz', test.try($q$select public.create_quiz(gen_random_uuid(),'x',70,'[]')$q$)<>'ok');
select test.check('P4 plain user cannot read analytics', test.try($q$select public.admin_analytics()$q$)<>'ok');
select test.check('P4 plain user cannot call fill_daily_topics', test.try($q$select public.fill_daily_topics(1)$q$)<>'ok');
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a2',true);
select test.check('P4 dry run reports new rows', (public.import_curriculum('{"categories":[{"code":"ZA","name":"Test Category","subjects":[{"name":"Test Subject","topics":[{"title":"T One"},{"title":"T Two"}]}]}]}'::jsonb,true)->>'topics_created')='2');
select test.check('P4 dry run changed nothing', test.count($q$select 1 from public.categories where code='ZA'$q$)=0);
select test.check('P4 apply creates rows', (public.import_curriculum('{"categories":[{"code":"ZA","name":"Test Category","subjects":[{"name":"Test Subject","topics":[{"title":"T One"},{"title":"T Two"}]}]}]}'::jsonb,false)->>'subjects_created')='1');
select test.check('P4 re-import is idempotent (no duplicates)', (public.import_curriculum('{"categories":[{"code":"ZA","name":"Test Category","subjects":[{"name":"Test Subject","topics":[{"title":"t one"}]}]}]}'::jsonb,false)->>'skipped')='1'
  and test.count($q$select 1 from public.topics t join public.subjects s on s.id=t.subject_id where s.slug='test-subject'$q$)=2);
select test.check('P4 subject in another category is a reported conflict, not a duplicate',
  jsonb_array_length(public.import_curriculum('{"categories":[{"code":"ZA","name":"Test Category","subjects":[{"name":"Logic","topics":[{"title":"x"}]}]}]}'::jsonb,false)->'conflicts')=1);
select test.check('P4 imported topics start as drafts', test.count($q$select 1 from public.topics where slug='t-one' and status='draft'$q$)=1);
select test.check('P4 bad quiz (two correct options) is rejected and rolled back',
  test.try($q$select public.create_quiz((select id from public.lessons limit 1),'Bad',70,'[{"prompt":"q","options":[{"text":"a","correct":true},{"text":"b","correct":true}]}]')$q$)<>'ok'
  and test.count($q$select 1 from public.quizzes where title='Bad'$q$)=0);
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000d',true);
select test.check('P4 admin analytics works', (public.admin_analytics()->>'users')::int >= 1);
commit;
begin; set local role service_role;
select test.check('P4 server fills 7 daily topics', public.fill_daily_topics(7)=7);
select test.check('P4 fill is idempotent', public.fill_daily_topics(7)=0);
commit;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from test.results;
select label as failed_check from test.results where not ok;
