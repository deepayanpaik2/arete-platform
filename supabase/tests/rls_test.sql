-- ARETE database test suite. Run after tests/apply_all.sh. Prints PASS/FAIL per check.
create schema if not exists test;
drop table if exists test.results; create table test.results(label text, ok boolean);
grant usage on schema test to public; grant all on test.results to public;
create or replace function test.try(q text) returns text language plpgsql as $f$
begin execute q; return 'ok'; exception when others then return sqlstate||': '||sqlerrm; end $f$;
create or replace function test.count(q text) returns bigint language plpgsql as $f$
declare n bigint; begin execute 'select count(*) from ('||q||') s' into n; return n; end $f$;
create or replace function test.dml_count(q text) returns bigint language plpgsql as $f$
declare n bigint; begin execute 'with u as ('||q||' returning 1) select count(*) from u' into n; return n; end $f$;
create or replace function test.scalar(q text) returns text language plpgsql as $f$
declare r text; begin execute q into r; return r; end $f$;
create or replace function test.check(label text, cond boolean) returns void language plpgsql as $f$
begin insert into test.results values (label, coalesce(cond,false));
 raise notice '% %', case when coalesce(cond,false) then 'PASS' else 'FAIL' end, label; end $f$;
grant execute on all functions in schema test to public;

-- Setup (superuser): users A,B,C plain; ED editor; AD admin; MOD community moderator
insert into auth.users (id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','a@x.test','{"full_name":"Alpha"}'),
 ('00000000-0000-0000-0000-00000000000b','b@x.test','{}'),
 ('00000000-0000-0000-0000-00000000000c','c@x.test','{}'),
 ('00000000-0000-0000-0000-00000000000d','d@x.test','{}'),
 ('00000000-0000-0000-0000-00000000000e','e@x.test','{}'),
 ('00000000-0000-0000-0000-00000000000f','f@x.test','{}');
insert into public.user_roles (user_id, role) values
 ('00000000-0000-0000-0000-00000000000d','admin'),('00000000-0000-0000-0000-00000000000e','editor');
insert into public.community_members (community_id,user_id,role)
 select id,'00000000-0000-0000-0000-00000000000f','moderator' from public.communities where slug='politics';
select test.check('new users get profile+preferences+settings',
  (select count(*) from public.profiles)=6 and (select count(*) from public.user_preferences)=6 and (select count(*) from public.user_settings)=6);
select test.check('curriculum seeded: 41 categories, 397 subjects, 327 topics',
  (select count(*) from public.categories)=41 and (select count(*) from public.subjects)=397 and (select count(*) from public.topics)=327);
select test.check('28 states and 8 union territories present',
  (select count(*) from public.topics t join public.subjects s on s.id=t.subject_id where s.slug='india-states')=28
  and (select count(*) from public.topics t join public.subjects s on s.id=t.subject_id where s.slug='india-union-territories')=8);
select test.check('Logic is cross-listed into Thinking & Intelligence',
  (select count(*) from public.subject_categories sc join public.subjects s on s.id=sc.subject_id join public.categories c on c.id=sc.category_id
    where s.slug='logic' and c.slug='thinking-and-intelligence')=1);
select test.check('every public table has RLS enabled',
  (select count(*) from pg_tables where schemaname='public' and not rowsecurity)=0);
select test.check('realtime publication has the 6 chosen tables',
  (select count(*) from pg_publication_tables where pubname='supabase_realtime')=6);
select test.check('duplicate category name (case-insensitive) rejected',
  test.try($q$insert into public.categories(code,slug,name) values ('ZZ1','zz1','mathematics')$q$)<>'ok');
select test.check('duplicate subject name rejected',
  test.try($q$insert into public.subjects(category_id,slug,name) select id,'logic-2','LOGIC' from public.categories limit 1$q$)<>'ok');

-- Profiles & roles (as user A)
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',true);
select test.check('A updates own profile', test.dml_count($q$update public.profiles set display_name='Alpha2' where id='00000000-0000-0000-0000-00000000000a'$q$)=1);
select test.check('A cannot update B profile', test.dml_count($q$update public.profiles set display_name='hack' where id='00000000-0000-0000-0000-00000000000b'$q$)=0);
select test.check('A cannot change own plan', test.try($q$update public.profiles set plan='pro' where id='00000000-0000-0000-0000-00000000000a'$q$)<>'ok');
select test.check('A cannot grant self admin', test.try($q$insert into public.user_roles(user_id,role) values ('00000000-0000-0000-0000-00000000000a','admin')$q$)<>'ok');
select test.check('A cannot read B settings', test.count($q$select 1 from public.user_settings where user_id='00000000-0000-0000-0000-00000000000b'$q$)=0);
select test.check('A can read own settings', test.count($q$select 1 from public.user_settings where user_id='00000000-0000-0000-0000-00000000000a'$q$)=1);
select test.check('A cannot insert audit log', test.try($q$insert into public.audit_logs(action,entity) values ('x','y')$q$)<>'ok');
select test.check('A cannot create a topic', test.try($q$insert into public.topics(subject_id,slug,title) select id,'zz','ZZ' from public.subjects limit 1$q$)<>'ok');
select test.check('A cannot create a lesson', test.try($q$insert into public.lessons(topic_id,slug,title) select id,'zz','ZZ' from public.topics limit 1$q$)<>'ok');
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',true);
select test.check('B sets profile private', test.dml_count($q$update public.profiles set visibility='private' where id='00000000-0000-0000-0000-00000000000b'$q$)=1);
commit;
begin; set local role anon;
select test.check('anon cannot see private profile', test.count($q$select 1 from public.profiles where id='00000000-0000-0000-0000-00000000000b'$q$)=0);
select test.check('anon sees public profile', test.count($q$select 1 from public.profiles where id='00000000-0000-0000-0000-00000000000a'$q$)=1);
select test.check('profile_cards still shows private user name only', test.count($q$select 1 from public.profile_cards where id='00000000-0000-0000-0000-00000000000b'$q$)=1);
select test.check('anon cannot write analytics with a user id', test.try($q$insert into public.analytics_events(user_id,event) values ('00000000-0000-0000-0000-00000000000a','x')$q$)<>'ok');
select test.check('anon can log anonymous analytics', test.try($q$insert into public.analytics_events(event) values ('page_view')$q$)='ok');
select test.check('anon cannot read analytics', test.count($q$select 1 from public.analytics_events$q$)=0);
select test.check('anon cannot write topics', test.try($q$update public.topics set title='x'$q$)<>'ok');
commit;

-- Editorial workflow (editor ED, admin AD)
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000e',true);
select test.check('editor creates draft lesson', test.try($q$insert into public.lessons(id,topic_id,slug,title,summary,search_text,body) select '10000000-0000-0000-0000-000000000001', id,'what-is-a-preamble','What is a preamble?','The introduction to a constitution.','preamble constitution introduction','{"intro":"x"}' from public.topics where slug='preamble'$q$)='ok');
select test.check('lesson cannot be published without a reference', test.try($q$update public.lessons set status='published' where id='10000000-0000-0000-0000-000000000001'$q$)<>'ok');
select test.check('editor cannot mark verified', test.try($q$update public.lessons set review_status='verified' where id='10000000-0000-0000-0000-000000000001'$q$)<>'ok');
select test.check('editor adds a reference', test.try($q$insert into public.lesson_references(lesson_id,citation,url,source_type) values ('10000000-0000-0000-0000-000000000001','Constitution of India, Preamble','https://legislative.gov.in/constitution-of-india/','official')$q$)='ok');
select test.check('editor publishes after reference added', test.try($q$update public.lessons set status='published' where id='10000000-0000-0000-0000-000000000001'$q$)='ok');
select test.check('editing body bumps version and snapshots revision',
  test.try($q$update public.lessons set body='{"intro":"y"}' where id='10000000-0000-0000-0000-000000000001'$q$)='ok'
  and test.scalar($q$select version from public.lessons where id='10000000-0000-0000-0000-000000000001'$q$)='2'
  and test.count($q$select 1 from public.lesson_revisions where lesson_id='10000000-0000-0000-0000-000000000001'$q$)=1);
select test.check('editor cannot delete a topic (admin only)', test.dml_count($q$delete from public.topics where slug='preamble'$q$)=0);
select test.check('editor creates quiz+question+options', test.try($q$
  with qz as (insert into public.quizzes(id,lesson_id,title,status) values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Check','published') returning id),
  qq as (insert into public.quiz_questions(id,quiz_id,prompt,explanation) select '30000000-0000-0000-0000-000000000001', id,'What is a preamble?','It introduces the text.' from qz returning id)
  insert into public.quiz_options(id,question_id,option_text,is_correct) select o.id, qq.id, o.t, o.c from qq, (values ('40000000-0000-0000-0000-000000000001'::uuid,'An introduction',true),('40000000-0000-0000-0000-000000000002'::uuid,'A penalty',false)) o(id,t,c)$q$)='ok');
select test.check('editor can read answers via get_quiz_for_editing', (public.get_quiz_for_editing('20000000-0000-0000-0000-000000000001')->'questions'->0->'options'->0) is not null);
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000d',true);
select test.check('admin can mark verified', test.try($q$update public.lessons set review_status='verified' where id='10000000-0000-0000-0000-000000000001'$q$)='ok');
select test.check('current affairs cannot be published without date+sources', test.try($q$insert into public.current_affairs_items(title,summary,published_on,status) values ('t','s',current_date,'published')$q$)<>'ok');
select test.check('current affairs publishes with verification date and sources', test.try($q$insert into public.current_affairs_items(title,summary,published_on,last_verified_on,sources,status) values ('t','s',current_date,current_date,'[{"title":"PIB","url":"https://pib.gov.in"}]','published')$q$)='ok');
select test.check('admin publishes an announcement', test.try($q$insert into public.announcements(title,body,published_at) values ('Welcome','Hello',now())$q$)='ok');
select test.check('admin adds a private and a public setting', test.try($q$insert into public.platform_settings(key,value,is_public) values ('secret_flag','1',false)$q$)='ok');
select test.check('admin deletes an unused topic', test.try($q$insert into public.topics(subject_id,slug,title) select id,'tmp','Tmp' from public.subjects limit 1$q$)='ok' and test.dml_count($q$delete from public.topics where slug='tmp'$q$)=1);
commit;

-- Public reading, search, quizzes, progress (A, anon)
begin; set local role anon;
select test.check('anon sees the published lesson', test.count($q$select 1 from public.lessons where id='10000000-0000-0000-0000-000000000001'$q$)=1);
select test.check('anon sees lesson references', test.count($q$select 1 from public.lesson_references where lesson_id='10000000-0000-0000-0000-000000000001'$q$)=1);
select test.check('anon cannot read quiz answers (column revoked)', test.try($q$select is_correct from public.quiz_options$q$)<>'ok');
select test.check('anon can read quiz option text', test.count($q$select option_text from public.quiz_options$q$)=2);
select test.check('anon sees only public settings', test.count($q$select 1 from public.platform_settings where key='secret_flag'$q$)=0 and test.count($q$select 1 from public.platform_settings where key='tagline'$q$)=1);
select test.check('anon sees the published announcement', test.count($q$select 1 from public.announcements$q$)=1);
select test.check('search finds the lesson by body text', test.count($q$select 1 from public.search_all('constitution') where entity_type='lesson'$q$)=1);
select test.check('search finds seeded subjects', test.count($q$select 1 from public.search_all('Quantum Mechanics') where entity_type='subject'$q$)>=1);
select test.check('search suggestions work', test.count($q$select 1 from public.search_suggest('Pre')$q$)>=1);
select test.check('anon cannot submit a quiz', test.try($q$select public.submit_quiz_attempt('20000000-0000-0000-0000-000000000001','[]')$q$)<>'ok');
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',true);
select test.check('A cannot read quiz answers', test.try($q$select is_correct from public.quiz_options$q$)<>'ok');
select test.check('A grades quiz server-side: correct answer passes',
  (public.submit_quiz_attempt('20000000-0000-0000-0000-000000000001','[{"question_id":"30000000-0000-0000-0000-000000000001","option_id":"40000000-0000-0000-0000-000000000001"}]')->>'passed')::boolean);
select test.check('quiz attempt is stored and readable by A', test.count($q$select 1 from public.quiz_attempts$q$)=1);
select test.check('A cannot forge a quiz attempt', test.try($q$insert into public.quiz_attempts(user_id,quiz_id,score,max_score,passed) values ('00000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-000000000001',1,1,true)$q$)<>'ok');
select test.check('completing a lesson records it and the streak',
  test.try($q$insert into public.user_learning_progress(user_id,lesson_id,status) values ('00000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000001','completed')$q$)='ok'
  and test.count($q$select 1 from public.completed_lessons$q$)=1
  and test.scalar($q$select current_streak from public.learning_streaks$q$)='1');
select test.check('A cannot write completed_lessons directly', test.try($q$insert into public.completed_lessons(user_id,lesson_id) values ('00000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000001')$q$)<>'ok');
select test.check('A cannot edit own streak', test.try($q$update public.learning_streaks set current_streak=999$q$)<>'ok' or test.scalar($q$select current_streak from public.learning_streaks$q$)='1');
select test.check('A bookmarks a lesson', test.try($q$insert into public.lesson_bookmarks(user_id,lesson_id) values ('00000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000001')$q$)='ok');
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',true);
select test.check('B cannot see A progress, bookmarks or attempts',
  test.count($q$select 1 from public.user_learning_progress$q$)=0 and test.count($q$select 1 from public.lesson_bookmarks$q$)=0 and test.count($q$select 1 from public.quiz_attempts$q$)=0);
commit;

-- Community
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',true);
select test.check('A cannot post without joining', test.try($q$insert into public.posts(id,community_id,title,body) select '50000000-0000-0000-0000-000000000001', id,'Hello world','First' from public.communities where slug='politics'$q$)<>'ok');
select test.check('A joins politics and science', test.try($q$insert into public.community_members(community_id,user_id) select id,'00000000-0000-0000-0000-00000000000a' from public.communities where slug in ('politics','science')$q$)='ok');
select test.check('A creates a post (author set by default)', test.try($q$insert into public.posts(id,community_id,title,body) select '50000000-0000-0000-0000-000000000001', id,'Hello world','First' from public.communities where slug='politics'$q$)='ok'
  and test.scalar($q$select author_id from public.posts where id='50000000-0000-0000-0000-000000000001'$q$)='00000000-0000-0000-0000-00000000000a');
select test.check('A cannot set own post score', test.try($q$insert into public.posts(community_id,title,score) select id,'Cheating post',99 from public.communities where slug='science'$q$)<>'ok');
select test.check('A cannot edit score later', test.try($q$update public.posts set score=500 where id='50000000-0000-0000-0000-000000000001'$q$)<>'ok');
select test.check('A creates a science post', test.try($q$insert into public.posts(id,community_id,title) select '50000000-0000-0000-0000-000000000002', id,'Science question' from public.communities where slug='science'$q$)='ok');
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',true);
select test.check('B cannot join as moderator', test.try($q$insert into public.community_members(community_id,user_id,role) select id,'00000000-0000-0000-0000-00000000000b','moderator' from public.communities where slug='politics'$q$)<>'ok');
select test.check('B joins politics as member', test.try($q$insert into public.community_members(community_id,user_id) select id,'00000000-0000-0000-0000-00000000000b' from public.communities where slug='politics'$q$)='ok');
select test.check('B upvotes: score becomes 1', test.try($q$insert into public.post_votes(post_id,user_id,value) values ('50000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b',1)$q$)='ok'
  and test.scalar($q$select score from public.posts where id='50000000-0000-0000-0000-000000000001'$q$)='1');
select test.check('B changes to downvote: score -1', test.try($q$update public.post_votes set value=-1 where post_id='50000000-0000-0000-0000-000000000001'$q$)='ok'
  and test.scalar($q$select score from public.posts where id='50000000-0000-0000-0000-000000000001'$q$)='-1');
select test.check('B cannot vote twice on one post', test.try($q$insert into public.post_votes(post_id,user_id,value) values ('50000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b',1)$q$)<>'ok');
select test.check('B removes vote: score 0', test.dml_count($q$delete from public.post_votes where post_id='50000000-0000-0000-0000-000000000001'$q$)=1
  and test.scalar($q$select score from public.posts where id='50000000-0000-0000-0000-000000000001'$q$)='0');
select test.check('B cannot vote as someone else', test.try($q$insert into public.post_votes(post_id,user_id,value) values ('50000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000a',1)$q$)<>'ok');
select test.check('B comments on A post', test.try($q$insert into public.comments(id,post_id,body) values ('60000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001','Nice')$q$)='ok'
  and test.scalar($q$select comment_count from public.posts where id='50000000-0000-0000-0000-000000000001'$q$)='1');
select test.check('B bookmarks and reports the post', test.try($q$insert into public.post_bookmarks(user_id,post_id) values ('00000000-0000-0000-0000-00000000000b','50000000-0000-0000-0000-000000000001')$q$)='ok'
  and test.try($q$insert into public.post_reports(post_id,reporter_id,reason) values ('50000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b','spam')$q$)='ok');
select test.check('B cannot report the same post twice', test.try($q$insert into public.post_reports(post_id,reporter_id,reason) values ('50000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b','spam again')$q$)<>'ok');
select test.check('B cannot see A notifications', test.count($q$select 1 from public.notifications where user_id='00000000-0000-0000-0000-00000000000a'$q$)=0);
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',true);
select test.check('A is notified of B comment', test.count($q$select 1 from public.notifications where type='post_reply'$q$)=1);
select test.check('A cannot forge notifications', test.try($q$insert into public.notifications(user_id,type) values ('00000000-0000-0000-0000-00000000000a','system')$q$)<>'ok');
select test.check('A can mark notification read', test.dml_count($q$update public.notifications set read_at=now()$q$)=1);
select test.check('A cannot rewrite notification content', test.try($q$update public.notifications set type='system'$q$)<>'ok');
select test.check('A replies to B: nested depth 1 and B gets notified', test.try($q$insert into public.comments(id,post_id,parent_id,body) values ('60000000-0000-0000-0000-000000000002','50000000-0000-0000-0000-000000000001','60000000-0000-0000-0000-000000000001','Thanks')$q$)='ok'
  and test.scalar($q$select depth from public.comments where id='60000000-0000-0000-0000-000000000002'$q$)='1');
select test.check('A cannot read the report on own post', test.count($q$select 1 from public.post_reports$q$)=0);
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',true);
select test.check('B received comment_reply notification', test.count($q$select 1 from public.notifications where type='comment_reply'$q$)=1);
commit;

-- Moderation
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000c',true);
select test.check('ordinary user cannot moderate', test.try($q$select public.moderate_content('post','50000000-0000-0000-0000-000000000001','removed','x')$q$)<>'ok');
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000f',true);
select test.check('moderator reads reports in own community', test.count($q$select 1 from public.post_reports$q$)=1);
select test.check('moderator removes a comment in own community', test.try($q$select public.moderate_content('comment','60000000-0000-0000-0000-000000000001','removed','abuse')$q$)='ok');
select test.check('moderator is scoped: cannot moderate another community', test.try($q$select public.moderate_content('post','50000000-0000-0000-0000-000000000002','removed','x')$q$)<>'ok');
select test.check('moderator logged action visible to them', test.count($q$select 1 from public.moderation_actions$q$)=1);
commit;
begin; set local role anon;
select test.check('removed comment hidden from public', test.count($q$select 1 from public.comments where id='60000000-0000-0000-0000-000000000001'$q$)=0);
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000d',true);
select test.check('admin removes any post', test.try($q$select public.moderate_content('post','50000000-0000-0000-0000-000000000002','removed','test')$q$)='ok');
commit;
begin; set local role anon;
select test.check('removed post hidden from public', test.count($q$select 1 from public.posts where id='50000000-0000-0000-0000-000000000002'$q$)=0);
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',true);
select test.check('author still sees own removed post', test.count($q$select 1 from public.posts where id='50000000-0000-0000-0000-000000000002'$q$)=1);
commit;
update public.posts set is_locked=true where id='50000000-0000-0000-0000-000000000001';
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',true);
select test.check('locked thread rejects new comments', test.try($q$insert into public.comments(post_id,body) values ('50000000-0000-0000-0000-000000000001','late')$q$)<>'ok');
commit;

-- Q&A
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',true);
select test.check('A asks a question', test.try($q$insert into public.questions(id,title,body) values ('70000000-0000-0000-0000-000000000001','Why is the sky blue?','Simple please')$q$)='ok');
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',true);
select test.check('B answers', test.try($q$insert into public.answers(id,question_id,body) values ('80000000-0000-0000-0000-000000000001','70000000-0000-0000-0000-000000000001','Rayleigh scattering')$q$)='ok');
select test.check('B cannot accept own answer', test.try($q$select public.accept_answer('80000000-0000-0000-0000-000000000001')$q$)<>'ok');
select test.check('B cannot write accepted_answer_id directly', test.try($q$update public.questions set accepted_answer_id='80000000-0000-0000-0000-000000000001'$q$)<>'ok');
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',true);
select test.check('A is notified of the answer', test.count($q$select 1 from public.notifications where type='answer'$q$)=1);
select test.check('A accepts the answer', test.try($q$select public.accept_answer('80000000-0000-0000-0000-000000000001')$q$)='ok'
  and test.scalar($q$select accepted_answer_id from public.questions where id='70000000-0000-0000-0000-000000000001'$q$)='80000000-0000-0000-0000-000000000001');
select test.check('A cannot write accepted_answer_id directly', test.try($q$update public.questions set accepted_answer_id=null$q$)<>'ok');
commit;

-- Rate limiting and privileged functions
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',true);
select test.check('clients cannot call check_rate_limit', test.try($q$select public.check_rate_limit('k',1,60)$q$)<>'ok');
select test.check('clients cannot call touch_streak', test.try($q$select public.touch_streak('00000000-0000-0000-0000-00000000000a')$q$)<>'ok');
select test.check('clients cannot read rate_limits', test.try($q$select * from public.rate_limits$q$)<>'ok');
commit;
begin; set local role service_role;
select test.check('server role: rate limit allows then blocks',
  public.check_rate_limit('ip:1',2,60) and public.check_rate_limit('ip:1',2,60) and not public.check_rate_limit('ip:1',2,60));
commit;

-- Account deletion: personal data cascades, public content survives anonymised
delete from auth.users where id='00000000-0000-0000-0000-00000000000a';
select test.check('deleting a user removes profile, progress, bookmarks, streak',
  (select count(*) from public.profiles where id='00000000-0000-0000-0000-00000000000a')=0
  and (select count(*) from public.user_learning_progress)=0 and (select count(*) from public.lesson_bookmarks)=0
  and (select count(*) from public.learning_streaks where user_id='00000000-0000-0000-0000-00000000000a')=0);
select test.check('deleted users posts remain with author nulled',
  (select count(*) from public.posts where id='50000000-0000-0000-0000-000000000001' and author_id is null)=1);

select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from test.results;
select label as failed_check from test.results where not ok;
