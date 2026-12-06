# ARETE Authentication Setup (`AUTHENTICATION_SETUP.md`)

ARETE uses **Supabase Auth** with **Google OAuth** and `@supabase/ssr` cookie-backed sessions.

## Architecture Flow
1. User clicks **Continue with Google** on `/auth`.
2. Browser calls `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: '${origin}/auth/callback?next=/dashboard' } })`.
3. After Google authentication, Supabase redirects to `/auth/callback` (`src/app/auth/callback/route.ts`).
4. The server route handler exchanges the PKCE `code` for a secure HTTP-only session cookie via `supabase.auth.exchangeCodeForSession(code)`.
5. Database trigger `public.handle_new_user()` automatically creates rows in `profiles`, `user_preferences`, `user_settings`, and `user_roles` (`member`).
6. `src/proxy.ts` refreshes auth cookies on incoming requests and redirects unauthenticated visitors from `/dashboard`, `/settings`, and `/admin` to `/auth`.

## Session Management & Account Deletion
- **Single-device sign-out:** `POST /api/auth/signout` (`{ global: false }`)
- **All-device sign-out:** `POST /api/auth/signout` (`{ global: true }`)
- **Account deletion:** `DELETE /api/auth/account` verifies the caller's session via `requireApiAuth()` and invokes `supabase.auth.admin.deleteUser(session.userId)` on the server using `SUPABASE_SERVICE_ROLE_KEY`, cascading deletion cleanly across user-owned records.
