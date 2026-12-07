# ARETE Database Setup

Everything is in `supabase/`. Migrations are numbered and must be applied in order. Never edit a migration that has already been applied; add a new numbered file instead.

## 1. Create the project
1. Go to supabase.com, create an account, then **New project**. Pick a region near your users (Mumbai for India) and save the database password.
2. In **Project settings → API** note the Project URL and the anon key. The service-role key is secret: it goes only in server environment variables, never in code or the browser.

## 2. Apply the migrations
Option A, Supabase CLI (recommended):
```
npm i -g supabase
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```
Option B, dashboard: open **SQL Editor** and run the files in `supabase/migrations/` in order, 0001 to 0008.

## 3. Seed the curriculum
Run `supabase/seed/seed.sql` in the SQL Editor. It is idempotent (safe to run twice). To regenerate it after editing the curriculum: `python3 supabase/seed/generate_seed.py`.
Expected counts: 41 categories, 397 subjects, 327 topics, 6 cross-listings, 8 communities.

## 4. Make yourself the first admin
Sign in once with Google (Phase 4 provides the login), then run in the SQL Editor:
```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'YOUR_EMAIL@example.com';
```
No application code can create an admin; only this SQL (run as the project owner) or an existing admin.

## 5. Verify
```sql
select count(*) from pg_tables where schemaname='public';                      -- 58
select count(*) from pg_tables where schemaname='public' and not rowsecurity;  -- 0
select count(*) from public.categories;                                        -- 41
```
Also in **Database → Replication**, the tables `notifications, posts, comments, announcements, answers, user_learning_progress` should be in `supabase_realtime`.

## 6. Re-running the automated tests locally
`tests/` holds a stub of the Supabase auth schema so the suite can run on plain PostgreSQL: `tests/apply_all.sh` rebuilds a throwaway database, then `psql -d arete_test -f tests/rls_test.sql` prints PASS/FAIL per check. The stub is for local testing only and must never be applied to Supabase. Against a real project, use `supabase start` (local Supabase) and run the same suite.

## Design notes
- Deleting a user cascades their private data (profile, progress, bookmarks, votes, notifications). Their posts, comments, questions and answers remain with the author shown as deleted.
- Clients never write counters (score, comment_count), roles, plan, quiz answers, streaks or notifications. Those change only through triggers and `SECURITY DEFINER` functions.
- Quiz answers cannot be read by clients; `submit_quiz_attempt()` grades on the server. Editors read them through `get_quiz_for_editing()`.
- Streak days use each user's timezone setting (default Asia/Kolkata).
- Not yet enforced in the database (planned for Phase 4 in the API layer): blocked-user filtering in feeds, rate limiting of anonymous analytics inserts, and community status changes (done by admin server routes using the service role).
