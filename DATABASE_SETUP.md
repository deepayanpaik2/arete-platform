# ARETE Database Setup (`DATABASE_SETUP.md`)

## 1. Create Supabase Project
1. Sign in to [Supabase](https://supabase.com) and click **New Project**.
2. Choose an organization, enter project name `arete-platform`, set a strong database password, and select the region closest to your primary users (e.g., `ap-south-1` Mumbai for India).
3. Wait ~2 minutes for database provisioning.

## 2. Collect API Credentials
In Supabase Dashboard → **Project Settings → API**:
- Copy **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- Copy **anon / public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Copy **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` (keep strictly private on server/local `.env.local` and Vercel Server Environment Variables)

## 3. Apply Migrations
Open **SQL Editor** in Supabase Dashboard (or use Supabase CLI `supabase db push`) and execute the three migration files in exact chronological order:
1. `supabase/migrations/20261206000001_initial_schema.sql`
2. `supabase/migrations/20261206000002_rls_and_realtime.sql`
3. `supabase/migrations/20261206000003_search_and_functions.sql`

## 4. Seed the Complete Curriculum
Ensure `.env.local` contains `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, then run:
```bash
npm run seed
```
This idempotently seeds all 39 Core Categories (A–AM), the India Knowledge Programme (28 States, 8 Union Territories, West Bengal, Odisha, Constitution, Current Affairs), 28 Sports, 8 Communities, 4 Learning Paths, and flagship verified lessons/articles/quizzes.

## 5. Promote Your First Administrator
After signing in once with Google so your `profiles` row is created, run this SQL in Supabase SQL Editor (replace `your_username`):
```sql
update public.profiles
set primary_role = 'admin'
where username = 'your_username';

insert into public.user_roles (user_id, role)
select id, 'admin' from public.profiles where username = 'your_username'
on conflict (user_id, role) do nothing;
```
