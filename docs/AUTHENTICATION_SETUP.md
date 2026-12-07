# Authentication

ARETE uses Supabase Auth with Google. Sessions are HttpOnly cookies managed by `@supabase/ssr`; `src/proxy.ts` refreshes them on each request and redirects signed-out visitors away from protected pages (`/dashboard`, `/profile`, `/settings`, `/notifications`, `/bookmarks`, `/admin`). The server verifies sessions with the Auth server (`getUser`), not by trusting a cookie.

Flow: browser calls `signInWithOAuth({ provider: "google", options: { redirectTo: <origin>/auth/callback?next=/dashboard } })` → Google → Supabase → `/auth/callback?code=...` → server exchanges the code, sets cookies, redirects to the validated `next` path. A database trigger creates the profile, preferences and settings rows for every new user.

## URLs to configure (exact values; Phase 8 walks through the clicks)
- Google Cloud, OAuth client (Web), **Authorized redirect URI**: `https://<your-project-ref>.supabase.co/auth/v1/callback`
- Supabase, Authentication, URL Configuration: **Site URL** = your production URL; **Redirect URLs** = `http://localhost:3000/auth/callback` and `https://<your-domain>/auth/callback`
- Supabase, Authentication, Providers, Google: paste the Google client ID and secret there (they are not app environment variables)
- Environment variables: see `.env.example`. `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` are server-only.

Sign-out everywhere: `POST /api/auth/signout {"scope":"global"}`. Account deletion: `DELETE /api/account`.
