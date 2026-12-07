# ARETE Security Architecture (`SECURITY.md`)

## Core Controls
1. **Row Level Security (RLS):** Enabled across all 48+ tables in `supabase/migrations/20261206000002_rls_and_realtime.sql`. Users can modify only their own profiles, bookmarks, learning progress, votes, and notifications.
2. **Privilege Escalation Prevention:**
   - Database trigger `trg_guard_profile_role` blocks any non-admin attempt to alter `profiles.primary_role`.
   - Administrative and editorial routes verify roles server-side via `requireApiAuth(['admin', ...])`.
   - `SUPABASE_SERVICE_ROLE_KEY` is isolated strictly to `src/lib/supabase/admin.ts` and `scripts/seed.ts` and never imported in Client Components.
3. **Quiz Integrity:** `quiz_options.is_correct` is evaluated strictly inside `POST /api/quizzes` on the server; client requests receive question options without answer flags.
4. **Input Validation & Rate Limiting:** Every write endpoint validates payloads via Zod (`src/lib/validations.ts`) and applies per-user/IP rate limits (`src/lib/rate-limit.ts`).
5. **Open Redirect Protection:** `/auth/callback` validates the `next` parameter to permit relative single-slash paths only.
6. **Environment Hygiene:** `.env.local` is ignored by Git; `.env.example` documents required keys without secrets.
