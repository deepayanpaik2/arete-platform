# ARETE — Digital Academy, Knowledge Library & Personal Mastery Platform

**Tagline:** *Become more than you are.*  
**Mission:** *Build a better, more knowledgeable, more capable human being.*

ARETE combines a structured multi-level knowledge library, verified encyclopedic articles, an India Knowledge Programme (History, Constitution, 28 States & 8 Union Territories, West Bengal & Odisha Special Programmes, Date-Aware Current Affairs), a 28-sport knowledge library, a Reddit-style discussion forum, a Quora-style Q&A system, real-time notifications, and a server-verified editorial & moderation studio.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack, Cache Components & Partial Prerendering)
- **Language:** TypeScript + React 19
- **Styling:** Tailwind CSS v4 + Custom Editorial Design System (`Instrument Serif`, `Plus Jakarta Sans`, `JetBrains Mono`)
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth (Google OAuth) + Supabase Realtime + Row-Level Security (RLS)
- **Validation:** Zod
- **Testing:** Vitest
- **Hosting:** Vercel

---

## Project Structure

```text
├── scripts/
│   └── seed.ts                        # Idempotent curriculum, India, sports & flagship lessons seeder
├── supabase/
│   └── migrations/
│       ├── 20261206000001_initial_schema.sql
│       ├── 20261206000002_rls_and_realtime.sql
│       └── 20261206000003_search_and_functions.sql
├── src/
│   ├── app/
│   │   ├── admin/                     # Server-verified Editor, Bulk Import, Moderation & Analytics
│   │   ├── api/                       # Zod-validated REST API routes
│   │   ├── articles/                  # Wikipedia-style verified articles & revision history
│   │   ├── auth/                      # Google OAuth UI & PKCE callback route
│   │   ├── community/                 # Reddit-style communities, posts, nested comments & votes
│   │   ├── dashboard/                 # Personal learning tracker, streaks, goals & bookmarks
│   │   ├── india/                     # India Knowledge Programme (28 States, 8 UTs, WB, Odisha)
│   │   ├── learn/[topicSlug]/         # 17-section multi-level learning page + quiz
│   │   ├── library/                   # Expandable Category -> Subject -> Topic browser
│   │   ├── profile/[username]/        # Scholar profile with privacy visibility controls
│   │   ├── qa/                        # Quora-style Questions & Answers
│   │   ├── search/                    # PostgreSQL Full-Text Search interface
│   │   ├── settings/                  # Profile, privacy, global sign-out & account deletion
│   │   └── sports/                    # 28-discipline Sports Knowledge Library
│   ├── components/                    # Modular UI, Auth, Community, Lesson, Admin & Layout components
│   ├── data/                          # Curriculum taxonomy & verified flagship lessons/articles
│   ├── lib/                           # Supabase clients, auth guards, rate limiter, Zod schemas
│   ├── proxy.ts                       # Next.js 16 session refresh & protected route proxy
│   └── types/                         # Shared TypeScript database definitions
└── tests/                             # Vitest verification suite
```

---

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your Supabase credentials (see `DATABASE_SETUP.md` and `GOOGLE_OAUTH_SETUP.md`).
3. **Run database migrations & seed:**
   Apply the 3 SQL migration files in `supabase/migrations/` in order, then run:
   ```bash
   npm run seed
   ```
4. **Start development server:**
   ```bash
   npm run dev
   ```
5. **Run verification checks:**
   ```bash
   npm run typecheck
   npm test
   npm run lint
   npm run build
   ```
